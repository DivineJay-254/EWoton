import express, { Request, Response, NextFunction } from 'express';
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import dotenv from 'dotenv';
import { createServer as createViteServer } from 'vite';

dotenv.config();

interface ServerFirebaseConfig {
  projectId: string;
  firestoreDatabaseId: string;
}

function loadFirebaseConfig(): ServerFirebaseConfig {
  const envProjectId = (
    process.env.FIREBASE_PROJECT_ID ||
    process.env.VITE_FIREBASE_PROJECT_ID ||
    ''
  ).trim();
  const envDbId = (
    process.env.FIRESTORE_DATABASE_ID ||
    process.env.VITE_FIREBASE_FIRESTORE_DATABASE_ID ||
    ''
  ).trim();

  if (envProjectId) {
    return {
      projectId: envProjectId,
      firestoreDatabaseId: envDbId || '(default)',
    };
  }

  const configPath = path.resolve(process.cwd(), 'firebase-applet-config.json');
  if (fs.existsSync(configPath)) {
    const parsed = JSON.parse(fs.readFileSync(configPath, 'utf8')) as Partial<ServerFirebaseConfig>;
    return {
      projectId: String(parsed.projectId || '').trim(),
      firestoreDatabaseId: String(parsed.firestoreDatabaseId || '(default)').trim() || '(default)',
    };
  }

  return {
    projectId: '',
    firestoreDatabaseId: '(default)',
  };
}

const firebaseConfig = loadFirebaseConfig();

const PORT = 3000;
const ROOT_DIR = process.cwd();
const STORAGE_ROOT = path.resolve(ROOT_DIR, 'storage');
const PRIVATE_AUDIO_DIR = path.resolve(STORAGE_ROOT, 'private_audio');
const PUBLIC_MEDIA_DIR = path.resolve(STORAGE_ROOT, 'public_media');
const COMMERCE_LEDGER_PATH = path.resolve(STORAGE_ROOT, 'commerce_ledger.json');

for (const dir of [STORAGE_ROOT, PRIVATE_AUDIO_DIR, PUBLIC_MEDIA_DIR]) {
  if (!fs.existsSync(dir)) {
    fs.mkdirSync(dir, { recursive: true });
  }
}

const SIGNING_SECRET =
  process.env.DOWNLOAD_TOKEN_SECRET && process.env.DOWNLOAD_TOKEN_SECRET.length >= 16
    ? process.env.DOWNLOAD_TOKEN_SECRET
    : crypto.randomBytes(32).toString('hex');

const BOOTSTRAP_ADMIN_EMAIL = 'divineakenak2@gmail.com';

interface LedgerOrderItem {
  productId: string;
  title: string;
  editionType: string;
  assetKey: string;
  unitPrice: number;
  quantity: number;
  downloadLimit: number;
}

interface LedgerOrder {
  id: string;
  orderCode: string;
  customerEmail: string;
  customerName: string;
  currency: 'KES' | 'USD' | 'GBP' | 'EUR';
  subtotal: number;
  discountAmount: number;
  totalAmount: number;
  discountCode?: string;
  items: LedgerOrderItem[];
  paymentMethod: 'mpesa' | 'card_stripe' | 'card_paystack' | 'paypal';
  paymentStatus: 'pending' | 'paid' | 'failed' | 'refunded';
  isTestOrder: boolean;
  providerRef: string;
  feeAmount: number;
  netAmount: number;
  createdAt: string;
  updatedAt: string;
}

interface LedgerEntitlement {
  id: string;
  orderCode: string;
  customerEmail: string;
  productId: string;
  productTitle: string;
  assetKey: string;
  downloadsUsed: number;
  downloadLimit: number;
  active: boolean;
  createdAt: string;
}

interface LedgerDownloadLog {
  id: string;
  entitlementId: string;
  orderCode: string;
  format: 'mp3' | 'wav';
  createdAt: string;
}

interface CommerceLedger {
  orders: LedgerOrder[];
  entitlements: LedgerEntitlement[];
  downloadLogs: LedgerDownloadLog[];
  uploadedAssets: Record<string, { filename: string; format: 'mp3' | 'wav'; sizeBytes: number; uploadedAt: string }[]>;
}

function loadLedger(): CommerceLedger {
  try {
    if (fs.existsSync(COMMERCE_LEDGER_PATH)) {
      const raw = fs.readFileSync(COMMERCE_LEDGER_PATH, 'utf8');
      const parsed = JSON.parse(raw) as Partial<CommerceLedger>;
      return {
        orders: Array.isArray(parsed.orders) ? parsed.orders : [],
        entitlements: Array.isArray(parsed.entitlements) ? parsed.entitlements : [],
        downloadLogs: Array.isArray(parsed.downloadLogs) ? parsed.downloadLogs : [],
        uploadedAssets: parsed.uploadedAssets && typeof parsed.uploadedAssets === 'object' ? parsed.uploadedAssets : {},
      };
    }
  } catch {
    // Initialize fresh ledger if file cannot be parsed
  }
  return { orders: [], entitlements: [], downloadLogs: [], uploadedAssets: {} };
}

function saveLedger(ledger: CommerceLedger): void {
  const tmpPath = `${COMMERCE_LEDGER_PATH}.tmp`;
  fs.writeFileSync(tmpPath, JSON.stringify(ledger, null, 2), 'utf8');
  fs.renameSync(tmpPath, COMMERCE_LEDGER_PATH);
}

function safeId(input: unknown): string {
  const str = String(input ?? '').trim();
  if (!/^[a-zA-Z0-9_-]{1,128}$/.test(str)) {
    throw new Error('Invalid identifier format');
  }
  return str;
}

function signHmac(payload: string): string {
  return crypto.createHmac('sha256', SIGNING_SECRET).update(payload).digest('hex');
}

function verifyHmac(payload: string, signatureHex: string): boolean {
  const expected = signHmac(payload);
  const a = Buffer.from(expected, 'hex');
  const b = Buffer.from(signatureHex, 'hex');
  if (a.length !== b.length) return false;
  return crypto.timingSafeEqual(a, b);
}

// ---------------------------------------------------------
// Firebase ID Token Verification (RS256 via Google Public Certs, no IAM needed)
// ---------------------------------------------------------
let cachedCerts: { certs: Record<string, string>; expiresAt: number } | null = null;

async function getGoogleCerts(): Promise<Record<string, string>> {
  const now = Date.now();
  if (cachedCerts && cachedCerts.expiresAt > now) {
    return cachedCerts.certs;
  }
  const resp = await fetch(
    'https://www.googleapis.com/robot/v1/metadata/x509/securetoken@system.gserviceaccount.com'
  );
  if (!resp.ok) {
    throw new Error('Unable to retrieve Firebase token signing certificates');
  }
  const certs = (await resp.json()) as Record<string, string>;
  cachedCerts = { certs, expiresAt: now + 3600 * 1000 };
  return certs;
}

interface VerifiedFirebaseUser {
  uid: string;
  email: string;
  email_verified: boolean;
}

async function verifyFirebaseBearer(token: string): Promise<VerifiedFirebaseUser> {
  const parts = token.split('.');
  if (parts.length !== 3) throw new Error('Malformed token');
  const [headerB64, payloadB64, sigB64] = parts;
  const header = JSON.parse(Buffer.from(headerB64, 'base64url').toString('utf8')) as { alg?: string; kid?: string };
  const payload = JSON.parse(Buffer.from(payloadB64, 'base64url').toString('utf8')) as {
    aud?: string;
    iss?: string;
    sub?: string;
    exp?: number;
    email?: string;
    email_verified?: boolean;
  };

  if (!firebaseConfig.projectId) {
    throw new Error('Firebase project configuration missing');
  }
  if (header.alg !== 'RS256' || !header.kid) throw new Error('Invalid token algorithm');
  if (payload.aud !== firebaseConfig.projectId) throw new Error('Token audience mismatch');
  if (payload.iss !== `https://securetoken.google.com/${firebaseConfig.projectId}`) {
    throw new Error('Token issuer mismatch');
  }
  if (!payload.sub || !payload.exp || payload.exp * 1000 < Date.now()) {
    throw new Error('Token expired');
  }

  const certs = await getGoogleCerts();
  const cert = certs[header.kid];
  if (!cert) throw new Error('Unknown signing key');

  const verifier = crypto.createVerify('RSA-SHA256');
  verifier.update(`${headerB64}.${payloadB64}`);
  const sigBuf = Buffer.from(sigB64, 'base64url');
  if (!verifier.verify(cert, sigBuf)) {
    throw new Error('Invalid token signature');
  }

  return {
    uid: payload.sub,
    email: payload.email || '',
    email_verified: Boolean(payload.email_verified),
  };
}

type StaffRole = 'super_admin' | 'artist_editor' | 'manager' | 'analyst';
const VALID_STAFF_ROLES: StaffRole[] = ['super_admin', 'artist_editor', 'manager', 'analyst'];

interface FirestoreRestDoc {
  fields?: Record<
    string,
    {
      stringValue?: string;
      booleanValue?: boolean;
      integerValue?: string;
      doubleValue?: number;
      mapValue?: {
        fields?: Record<string, { integerValue?: string; doubleValue?: number; stringValue?: string }>;
      };
    }
  >;
}

async function fetchFirestoreDocument(
  collectionPath: string,
  docId: string,
  bearerToken?: string
): Promise<FirestoreRestDoc | null> {
  if (!firebaseConfig.projectId) return null;
  const url = `https://firestore.googleapis.com/v1/projects/${encodeURIComponent(
    firebaseConfig.projectId
  )}/databases/${encodeURIComponent(
    firebaseConfig.firestoreDatabaseId || '(default)'
  )}/documents/${collectionPath}/${encodeURIComponent(docId)}`;

  const headers: Record<string, string> = {};
  if (bearerToken) {
    headers.Authorization = `Bearer ${bearerToken}`;
  }
  const resp = await fetch(url, { headers });
  if (!resp.ok) return null;
  return (await resp.json()) as FirestoreRestDoc;
}

const staffRoleCache = new Map<string, { role: StaffRole; expiresAt: number }>();

async function resolveStaffRole(
  user: VerifiedFirebaseUser,
  idToken: string
): Promise<StaffRole | null> {
  if (user.email.toLowerCase() === BOOTSTRAP_ADMIN_EMAIL.toLowerCase()) {
    return 'super_admin';
  }

  const cached = staffRoleCache.get(user.uid);
  if (cached && cached.expiresAt > Date.now()) {
    return cached.role;
  }

  const adminDoc = await fetchFirestoreDocument('admins', user.uid, idToken);
  const roleVal = adminDoc?.fields?.role?.stringValue as StaffRole | undefined;
  if (roleVal && VALID_STAFF_ROLES.includes(roleVal)) {
    staffRoleCache.set(user.uid, { role: roleVal, expiresAt: Date.now() + 60 * 1000 });
    return roleVal;
  }

  return null;
}

interface AuthenticatedRequest extends Request {
  firebaseUser?: VerifiedFirebaseUser & { role: StaffRole };
}

function requireStaffRoles(allowedRoles: StaffRole[] = VALID_STAFF_ROLES) {
  return async (
    req: AuthenticatedRequest,
    res: Response,
    next: NextFunction
  ): Promise<void> => {
    try {
      const authHeader = req.headers.authorization || '';
      if (!authHeader.startsWith('Bearer ')) {
        res.status(401).json({ error: 'Authentication required' });
        return;
      }
      const token = authHeader.slice(7).trim();
      const verified = await verifyFirebaseBearer(token);
      if (!verified.email_verified) {
        res.status(403).json({ error: 'Verified email required' });
        return;
      }
      const role = await resolveStaffRole(verified, token);
      if (!role || !allowedRoles.includes(role)) {
        res.status(403).json({ error: 'Authorized EWOTON staff role required' });
        return;
      }
      req.firebaseUser = { ...verified, role };
      next();
    } catch (err) {
      res.status(401).json({ error: err instanceof Error ? err.message : 'Invalid token' });
    }
  };
}

function getGatewayStatus() {
  return {
    mpesa: Boolean(
      process.env.MPESA_CONSUMER_KEY &&
      process.env.MPESA_CONSUMER_SECRET &&
      process.env.MPESA_PASSKEY &&
      process.env.MPESA_SHORTCODE
    ),
    stripe: Boolean(process.env.STRIPE_SECRET_KEY),
    paystack: Boolean(process.env.PAYSTACK_SECRET_KEY),
    paypal: Boolean(process.env.PAYPAL_CLIENT_ID && process.env.PAYPAL_CLIENT_SECRET),
    youtube: Boolean(process.env.YOUTUBE_API_KEY),
  };
}

function getAppBaseUrl(req: Request): string {
  if (process.env.APP_URL && process.env.APP_URL !== 'MY_APP_URL') {
    return process.env.APP_URL.replace(/\/$/, '');
  }
  const proto = req.headers['x-forwarded-proto'] || req.protocol || 'http';
  const host = req.headers['x-forwarded-host'] || req.get('host') || `localhost:${PORT}`;
  return `${proto}://${host}`;
}

async function startServer() {
  const app = express();
  app.set('trust proxy', 1);

  // Raw body capture for payment webhook signature verification
  app.use(
    express.json({
      limit: '15mb',
      verify: (req: Request & { rawBody?: Buffer }, _res, buf) => {
        req.rawBody = buf;
      },
    })
  );

  // Serve uploaded editorial/product images safely from PUBLIC_MEDIA_DIR
  app.use('/media', express.static(PUBLIC_MEDIA_DIR, { maxAge: '7d' }));

  app.get('/favicon.ico', (_req, res) => {
    res.redirect(301, '/favicon.svg');
  });

  // ---------------------------------------------------------
  // SEO: Dynamic XML Sitemap & Robots.txt
  // ---------------------------------------------------------
  app.get('/robots.txt', (req, res) => {
    const base = getAppBaseUrl(req);
    res.type('text/plain').send(
      [
        'User-agent: *',
        'Allow: /',
        'Disallow: /admin',
        'Disallow: /api/',
        'Disallow: /downloads/',
        `Sitemap: ${base}/sitemap.xml`,
      ].join('\n')
    );
  });

  app.get('/sitemap.xml', (req, res) => {
    const base = getAppBaseUrl(req);
    const routes = [
      '/',
      '/music',
      '/music/ewotions',
      '/music/ground-zero',
      '/videos',
      '/about',
      '/events',
      '/gallery',
      '/journal',
      '/store',
      '/contact',
      '/legal',
    ];
    const urls = routes
      .map(
        (route) => `  <url>
    <loc>${base}${route}</loc>
    <changefreq>weekly</changefreq>
    <priority>${route === '/' ? '1.0' : '0.8'}</priority>
  </url>`
      )
      .join('\n');

    res.type('application/xml').send(
      `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls}\n</urlset>`
    );
  });

  // ---------------------------------------------------------
  // YouTube Channel Integration (@ewoton — Data API v3 + Public Feed Fallback)
  // ---------------------------------------------------------
  const OFFICIAL_YT_CHANNEL_ID = 'UCLz3daC8UAvwgbIcTXur09w';
  const OFFICIAL_YT_HANDLE_URL = 'https://www.youtube.com/@ewoton';
  const OFFICIAL_YT_FEED_URL = `https://www.youtube.com/feeds/videos.xml?channel_id=${OFFICIAL_YT_CHANNEL_ID}`;

  const decodeXmlEntities = (str: string): string =>
    str
      .replace(/&amp;/g, '&')
      .replace(/&quot;/g, '"')
      .replace(/&#39;|&apos;|&#x27;/g, "'")
      .replace(/&lt;/g, '<')
      .replace(/&gt;/g, '>')
      .trim();

  let ytCache: {
    expiresAt: number;
    payload: Record<string, unknown>;
  } | null = null;

  app.get('/api/youtube/channel', async (req, res) => {
    const forceRefresh = req.query.refresh === '1';
    if (!forceRefresh && ytCache && ytCache.expiresAt > Date.now()) {
      res.json(ytCache.payload);
      return;
    }

    const apiKey = process.env.YOUTUBE_API_KEY;
    if (apiKey) {
      try {
        const channelUrl = new URL('https://www.googleapis.com/youtube/v3/channels');
        channelUrl.searchParams.set('part', 'snippet,contentDetails,statistics');
        channelUrl.searchParams.set('forHandle', 'ewoton');
        channelUrl.searchParams.set('key', apiKey);

        const channelResp = await fetch(channelUrl.toString());
        if (channelResp.ok) {
          const channelJson = (await channelResp.json()) as {
            items?: Array<{
              id: string;
              snippet: { title: string; description: string; thumbnails?: { high?: { url: string } } };
              contentDetails?: { relatedPlaylists?: { uploads?: string } };
              statistics?: { subscriberCount?: string; videoCount?: string };
            }>;
          };

          const channel = channelJson.items?.[0];
          if (channel) {
            const uploadsPlaylistId = channel.contentDetails?.relatedPlaylists?.uploads;
            let videos: Array<{
              youtubeVideoId: string;
              title: string;
              description: string;
              publishedAt: string;
              thumbnailUrl: string;
            }> = [];

            if (uploadsPlaylistId) {
              const itemsUrl = new URL('https://www.googleapis.com/youtube/v3/playlistItems');
              itemsUrl.searchParams.set('part', 'snippet');
              itemsUrl.searchParams.set('playlistId', uploadsPlaylistId);
              itemsUrl.searchParams.set('maxResults', '25');
              itemsUrl.searchParams.set('key', apiKey);

              const itemsResp = await fetch(itemsUrl.toString());
              if (itemsResp.ok) {
                const itemsJson = (await itemsResp.json()) as {
                  items?: Array<{
                    snippet?: {
                      title?: string;
                      description?: string;
                      publishedAt?: string;
                      resourceId?: { videoId?: string };
                      thumbnails?: { high?: { url?: string }; medium?: { url?: string } };
                    };
                  }>;
                };
                videos = (itemsJson.items || [])
                  .filter((item) => Boolean(item.snippet?.resourceId?.videoId))
                  .map((item) => ({
                    youtubeVideoId: item.snippet!.resourceId!.videoId!,
                    title: item.snippet?.title || 'Untitled Video',
                    description: item.snippet?.description || '',
                    publishedAt: item.snippet?.publishedAt || '',
                    thumbnailUrl:
                      item.snippet?.thumbnails?.high?.url ||
                      item.snippet?.thumbnails?.medium?.url ||
                      `https://i.ytimg.com/vi/${item.snippet!.resourceId!.videoId!}/hqdefault.jpg`,
                  }));
              }
            }

            const playlistsUrl = new URL('https://www.googleapis.com/youtube/v3/playlists');
            playlistsUrl.searchParams.set('part', 'snippet,contentDetails');
            playlistsUrl.searchParams.set('channelId', channel.id);
            playlistsUrl.searchParams.set('maxResults', '15');
            playlistsUrl.searchParams.set('key', apiKey);

            let playlists: Array<{ id: string; title: string; itemCount: number }> = [];
            const playlistsResp = await fetch(playlistsUrl.toString());
            if (playlistsResp.ok) {
              const playlistsJson = (await playlistsResp.json()) as {
                items?: Array<{ id: string; snippet?: { title?: string }; contentDetails?: { itemCount?: number } }>;
              };
              playlists = (playlistsJson.items || []).map((pl) => ({
                id: pl.id,
                title: pl.snippet?.title || 'Playlist',
                itemCount: pl.contentDetails?.itemCount || 0,
              }));
            }

            const apiPayload = {
              configured: true,
              source: 'youtube_data_api',
              channelHandle: '@ewoton',
              channelId: channel.id,
              channelTitle: channel.snippet.title,
              channelDescription: channel.snippet.description,
              avatarUrl: channel.snippet.thumbnails?.high?.url || '',
              channelUrl: OFFICIAL_YT_HANDLE_URL,
              videos,
              playlists,
            };
            ytCache = { expiresAt: Date.now() + 10 * 60 * 1000, payload: apiPayload };
            res.json(apiPayload);
            return;
          }
        }
      } catch {
        // Fall through cleanly to official public feed parser
      }
    }

    try {
      const ytHeaders = {
        'User-Agent': 'Mozilla/5.0 (compatible; EWOTONOfficialSite/1.0)',
        'Accept-Language': 'en-US,en;q=0.9',
      };

      const [feedResp, pageResp] = await Promise.all([
        fetch(OFFICIAL_YT_FEED_URL, { headers: ytHeaders }),
        fetch(OFFICIAL_YT_HANDLE_URL, { headers: ytHeaders }).catch(() => null),
      ]);

      if (!feedResp.ok) {
        res.status(502).json({
          configured: false,
          channelHandle: '@ewoton',
          channelUrl: OFFICIAL_YT_HANDLE_URL,
          videos: [],
          playlists: [],
          message: 'Unable to reach official @ewoton YouTube channel feed at this moment.',
        });
        return;
      }

      const feedXml = await feedResp.text();
      let channelTitle = 'Ewoton';
      let channelDescription = '';
      let avatarUrl = '';

      if (pageResp && pageResp.ok) {
        const html = await pageResp.text();
        const dataMatch = html.match(/var ytInitialData = (\{.*?\});<\/script>/);
        if (dataMatch) {
          try {
            const parsed = JSON.parse(dataMatch[1]) as {
              metadata?: {
                channelMetadataRenderer?: {
                  title?: string;
                  description?: string;
                  avatar?: { thumbnails?: Array<{ url?: string }> };
                };
              };
            };
            const meta = parsed.metadata?.channelMetadataRenderer;
            if (meta?.title) channelTitle = meta.title.trim();
            if (meta?.description) channelDescription = meta.description.trim();
            const thumbs = meta?.avatar?.thumbnails || [];
            if (thumbs.length > 0) avatarUrl = thumbs[thumbs.length - 1]?.url || '';
          } catch {
            // Keep default channel metadata
          }
        }
      }

      const entries = [...feedXml.matchAll(/<entry>([\s\S]*?)<\/entry>/g)].map((m) => {
        const block = m[1];
        const videoId = (block.match(/<yt:videoId>(.*?)<\/yt:videoId>/)?.[1] || '').trim();
        const title = decodeXmlEntities(block.match(/<title>([\s\S]*?)<\/title>/)?.[1] || '');
        const publishedAt = (block.match(/<published>(.*?)<\/published>/)?.[1] || '').trim();
        const description = decodeXmlEntities(
          block.match(/<media:description>([\s\S]*?)<\/media:description>/)?.[1] || ''
        );
        return {
          youtubeVideoId: videoId,
          title,
          description,
          publishedAt,
          thumbnailUrl: `https://i.ytimg.com/vi/${videoId}/hqdefault.jpg`,
        };
      }).filter((v) => /^[A-Za-z0-9_-]{6,32}$/.test(v.youtubeVideoId));

      const feedPayload = {
        configured: true,
        source: 'youtube_public_feed',
        channelHandle: '@ewoton',
        channelId: OFFICIAL_YT_CHANNEL_ID,
        channelTitle,
        channelDescription,
        avatarUrl,
        channelUrl: OFFICIAL_YT_HANDLE_URL,
        videos: entries,
        playlists: [],
      };
      ytCache = { expiresAt: Date.now() + 10 * 60 * 1000, payload: feedPayload };
      res.json(feedPayload);
    } catch (err) {
      res.status(500).json({ error: err instanceof Error ? err.message : 'YouTube synchronization failed' });
    }
  });

  // ---------------------------------------------------------
  // Public Gateway Capabilities
  // ---------------------------------------------------------
  app.get('/api/store/config', (_req, res) => {
    const ledger = loadLedger();
    res.json({
      gateways: getGatewayStatus(),
      supportedCurrencies: ['KES', 'USD', 'GBP', 'EUR'],
      availableAudioAssets: Object.keys(ledger.uploadedAssets),
    });
  });

  // ---------------------------------------------------------
  // Checkout & Server-Side Payment Initiation
  // ---------------------------------------------------------
  app.post('/api/payments/initiate', async (req, res) => {
    try {
      const {
        customerEmail,
        customerName,
        currency,
        paymentMethod,
        mpesaPhone,
        discountCode,
        discountPercent,
        items,
      } = req.body as {
        customerEmail?: string;
        customerName?: string;
        currency?: 'KES' | 'USD' | 'GBP' | 'EUR';
        paymentMethod?: 'mpesa' | 'card_stripe' | 'card_paystack' | 'paypal';
        mpesaPhone?: string;
        discountCode?: string;
        discountPercent?: number;
        items?: Array<{
          productId: string;
          title: string;
          editionType: string;
          assetKey: string;
          unitPrice: number;
          quantity: number;
          downloadLimit?: number;
        }>;
      };

      if (!customerEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(customerEmail)) {
        res.status(400).json({ error: 'Valid customer email is required' });
        return;
      }
      if (!customerName || customerName.trim().length < 2) {
        res.status(400).json({ error: 'Customer name is required' });
        return;
      }
      if (!currency || !['KES', 'USD', 'GBP', 'EUR'].includes(currency)) {
        res.status(400).json({ error: 'Unsupported currency' });
        return;
      }
      if (!paymentMethod || !['mpesa', 'card_stripe', 'card_paystack', 'paypal'].includes(paymentMethod)) {
        res.status(400).json({ error: 'Unsupported payment method' });
        return;
      }
      if (!Array.isArray(items) || items.length === 0 || items.length > 25) {
        res.status(400).json({ error: 'Cart must contain 1 to 25 items' });
        return;
      }

      if (paymentMethod === 'mpesa' && currency !== 'KES') {
        res.status(400).json({ error: 'M-Pesa checkout requires KES currency' });
        return;
      }

      const sanitizedItems: LedgerOrderItem[] = await Promise.all(
        items.map(async (item) => {
          const cleanProductId = safeId(item.productId);
          let resolvedUnitPrice = Number.isFinite(Number(item.unitPrice))
            ? Math.max(0, Number(item.unitPrice))
            : 0;
          let resolvedLimit = Math.max(1, Math.min(50, Math.floor(Number(item.downloadLimit) || 5)));

          // Enforce authoritative catalog price and download limit when product exists in Firestore
          const productDoc = await fetchFirestoreDocument('musicProducts', cleanProductId);
          if (productDoc?.fields) {
            const priceField = productDoc.fields.prices?.mapValue?.fields?.[currency];
            const firestorePrice = Number(
              priceField?.doubleValue ?? priceField?.integerValue ?? NaN
            );
            if (Number.isFinite(firestorePrice) && firestorePrice >= 0) {
              resolvedUnitPrice = firestorePrice;
            }
            const firestoreLimit = Number(
              productDoc.fields.downloadLimit?.integerValue ??
                productDoc.fields.downloadLimit?.doubleValue ??
                NaN
            );
            if (Number.isFinite(firestoreLimit) && firestoreLimit >= 1) {
              resolvedLimit = Math.max(1, Math.min(50, Math.floor(firestoreLimit)));
            }
          }

          return {
            productId: cleanProductId,
            title: String(item.title || '').slice(0, 180),
            editionType: String(item.editionType || 'single_mp3').slice(0, 64),
            assetKey: safeId(item.assetKey),
            unitPrice: resolvedUnitPrice,
            quantity: Math.max(1, Math.min(10, Math.floor(Number(item.quantity) || 1))),
            downloadLimit: resolvedLimit,
          };
        })
      );

      // Never trust client-supplied discountPercent; validate discountCode server-side
      let verifiedDiscountPercent = 0;
      let normalizedDiscountCode: string | undefined;
      if (discountCode && String(discountCode).trim().length > 0) {
        normalizedDiscountCode = String(discountCode).trim().toUpperCase();
        if (!/^[A-Z0-9_-]{2,40}$/.test(normalizedDiscountCode)) {
          res.status(400).json({ error: 'Invalid discount code format' });
          return;
        }
        const discountDoc = await fetchFirestoreDocument('discountCodes', normalizedDiscountCode);
        const isActive = discountDoc?.fields?.active?.booleanValue === true;
        const maxRedemptions = Number(
          discountDoc?.fields?.maxRedemptions?.integerValue ??
            discountDoc?.fields?.maxRedemptions?.doubleValue ??
            0
        );
        const redemptions = Number(
          discountDoc?.fields?.redemptions?.integerValue ??
            discountDoc?.fields?.redemptions?.doubleValue ??
            0
        );
        const pctRaw = Number(
          discountDoc?.fields?.percentOff?.integerValue ??
            discountDoc?.fields?.percentOff?.doubleValue ??
            0
        );

        if (!discountDoc || !isActive || (maxRedemptions > 0 && redemptions >= maxRedemptions)) {
          res.status(400).json({ error: 'Discount code is invalid or inactive' });
          return;
        }
        verifiedDiscountPercent = Math.max(0, Math.min(90, pctRaw));
      } else if (Number(discountPercent) > 0) {
        res.status(400).json({ error: 'Valid discount code required for discount' });
        return;
      }

      const subtotal = sanitizedItems.reduce((sum, i) => sum + i.unitPrice * i.quantity, 0);
      const discountAmount = Math.round((subtotal * verifiedDiscountPercent) / 100);
      const totalAmount = Math.max(0, subtotal - discountAmount);

      const orderId = `ord_${crypto.randomBytes(8).toString('hex')}`;
      const orderCode = `EWO-${crypto.randomBytes(6).toString('hex').toUpperCase()}`;
      const nowIso = new Date().toISOString();
      const gateways = getGatewayStatus();
      const baseUrl = getAppBaseUrl(req);

      let checkoutUrl: string | null = null;
      let providerRef = `pending_${orderCode}`;
      let mode: 'live_gateway' | 'gateway_not_configured' = 'gateway_not_configured';

      // Live Paystack initialization if key is configured
      if (paymentMethod === 'card_paystack' && gateways.paystack && process.env.PAYSTACK_SECRET_KEY) {
        const paystackResp = await fetch('https://api.paystack.co/transaction/initialize', {
          method: 'POST',
          headers: {
            Authorization: `Bearer ${process.env.PAYSTACK_SECRET_KEY}`,
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({
            email: customerEmail,
            amount: Math.round(totalAmount * 100),
            currency,
            reference: orderCode,
            callback_url: `${baseUrl}/downloads/${orderCode}`,
          }),
        });
        const paystackData = (await paystackResp.json()) as {
          status?: boolean;
          data?: { authorization_url?: string; reference?: string };
          message?: string;
        };
        if (paystackResp.ok && paystackData.status && paystackData.data?.authorization_url) {
          checkoutUrl = paystackData.data.authorization_url;
          providerRef = paystackData.data.reference || orderCode;
          mode = 'live_gateway';
        }
      }

      // Live Stripe Checkout Session initialization if key is configured
      if (paymentMethod === 'card_stripe' && gateways.stripe && process.env.STRIPE_SECRET_KEY) {
        const params = new URLSearchParams();
        params.append('mode', 'payment');
        params.append('customer_email', customerEmail);
        params.append('client_reference_id', orderCode);
        params.append('success_url', `${baseUrl}/downloads/${orderCode}?session_id={CHECKOUT_SESSION_ID}`);
        params.append('cancel_url', `${baseUrl}/store?cancelled=${orderCode}`);
        sanitizedItems.forEach((item, idx) => {
          params.append(`line_items[${idx}][price_data][currency]`, currency.toLowerCase());
          params.append(`line_items[${idx}][price_data][product_data][name]`, item.title);
          params.append(
            `line_items[${idx}][price_data][unit_amount]`,
            String(Math.round(item.unitPrice * 100))
          );
          params.append(`line_items[${idx}][quantity]`, String(item.quantity));
        });

        const stripeResp = await fetch('https://api.stripe.com/v1/checkout/sessions', {
          method: 'POST',
          headers: {
            Authorization: `Bearer ${process.env.STRIPE_SECRET_KEY}`,
            'Content-Type': 'application/x-www-form-urlencoded',
          },
          body: params.toString(),
        });
        const stripeData = (await stripeResp.json()) as { id?: string; url?: string };
        if (stripeResp.ok && stripeData.url) {
          checkoutUrl = stripeData.url;
          providerRef = stripeData.id || orderCode;
          mode = 'live_gateway';
        }
      }

      // Live M-Pesa STK Push initiation if Daraja credentials are configured
      if (paymentMethod === 'mpesa' && gateways.mpesa) {
        const normalizedPhone = String(mpesaPhone || '').replace(/\D/g, '');
        if (!/^2547\d{8}$|^2541\d{8}$|^07\d{8}$|^01\d{8}$/.test(normalizedPhone)) {
          res.status(400).json({ error: 'Provide a valid Kenyan phone number (e.g. 2547XXXXXXXX or 07XXXXXXXX)' });
          return;
        }
        const msisdn = normalizedPhone.startsWith('0') ? `254${normalizedPhone.slice(1)}` : normalizedPhone;
        const creds = Buffer.from(
          `${process.env.MPESA_CONSUMER_KEY}:${process.env.MPESA_CONSUMER_SECRET}`
        ).toString('base64');
        const tokenResp = await fetch(
          'https://sandbox.safaricom.co.ke/oauth/v1/generate?grant_type=client_credentials',
          { headers: { Authorization: `Basic ${creds}` } }
        );
        if (tokenResp.ok) {
          const { access_token } = (await tokenResp.json()) as { access_token: string };
          const timestamp = new Date().toISOString().replace(/[-T:.Z]/g, '').slice(0, 14);
          const shortcode = process.env.MPESA_SHORTCODE!;
          const password = Buffer.from(`${shortcode}${process.env.MPESA_PASSKEY}${timestamp}`).toString('base64');
          const stkResp = await fetch('https://sandbox.safaricom.co.ke/mpesa/stkpush/v1/processrequest', {
            method: 'POST',
            headers: {
              Authorization: `Bearer ${access_token}`,
              'Content-Type': 'application/json',
            },
            body: JSON.stringify({
              BusinessShortCode: shortcode,
              Password: password,
              Timestamp: timestamp,
              TransactionType: 'CustomerPayBillOnline',
              Amount: Math.max(1, Math.round(totalAmount)),
              PartyA: msisdn,
              PartyB: shortcode,
              PhoneNumber: msisdn,
              CallBackURL: process.env.MPESA_WEBHOOK_SECRET
                ? `${baseUrl}/api/payments/webhook/mpesa?token=${encodeURIComponent(
                    process.env.MPESA_WEBHOOK_SECRET
                  )}`
                : `${baseUrl}/api/payments/webhook/mpesa`,
              AccountReference: orderCode,
              TransactionDesc: 'EWOTON Digital Music',
            }),
          });
          const stkJson = (await stkResp.json()) as { CheckoutRequestID?: string };
          if (stkResp.ok && stkJson.CheckoutRequestID) {
            providerRef = stkJson.CheckoutRequestID;
            mode = 'live_gateway';
          }
        }
      }

      const ledger = loadLedger();
      const order: LedgerOrder = {
        id: orderId,
        orderCode,
        customerEmail: customerEmail.trim().toLowerCase(),
        customerName: customerName.trim(),
        currency,
        subtotal,
        discountAmount,
        totalAmount,
        discountCode: normalizedDiscountCode,
        items: sanitizedItems,
        paymentMethod,
        paymentStatus: 'pending',
        isTestOrder: mode !== 'live_gateway',
        providerRef,
        feeAmount: 0,
        netAmount: totalAmount,
        createdAt: nowIso,
        updatedAt: nowIso,
      };
      ledger.orders.unshift(order);
      saveLedger(ledger);

      const initiationSig = signHmac(`${orderCode}:${totalAmount}:${currency}`);

      res.json({
        orderId,
        orderCode,
        mode,
        checkoutUrl,
        providerRef,
        initiationSig,
        totalAmount,
        currency,
        paymentMethod,
      });
    } catch (err) {
      res.status(500).json({ error: err instanceof Error ? err.message : 'Checkout initiation failed' });
    }
  });

  // ---------------------------------------------------------
  // Server-Side Payment Verification & Entitlement Granting
  // ---------------------------------------------------------
  app.post('/api/payments/verify', async (req, res) => {
    try {
      const { orderCode, initiationSig, sessionId, confirmTestOrder } = req.body as {
        orderCode?: string;
        initiationSig?: string;
        sessionId?: string;
        confirmTestOrder?: boolean;
      };

      const cleanCode = safeId(orderCode);
      const ledger = loadLedger();
      const order = ledger.orders.find((o) => o.orderCode === cleanCode);
      if (!order) {
        res.status(404).json({ error: 'Order not found' });
        return;
      }

      if (order.paymentStatus === 'paid') {
        const entitlements = ledger.entitlements.filter((e) => e.orderCode === order.orderCode);
        res.json({ verified: true, order, entitlements });
        return;
      }

      let verified = false;

      // Live Stripe verification
      if (order.paymentMethod === 'card_stripe' && process.env.STRIPE_SECRET_KEY && sessionId) {
        const resp = await fetch(`https://api.stripe.com/v1/checkout/sessions/${encodeURIComponent(sessionId)}`, {
          headers: { Authorization: `Bearer ${process.env.STRIPE_SECRET_KEY}` },
        });
        if (resp.ok) {
          const data = (await resp.json()) as { payment_status?: string; client_reference_id?: string };
          if (data.payment_status === 'paid' && data.client_reference_id === order.orderCode) {
            verified = true;
            order.isTestOrder = false;
          }
        }
      }

      // Live Paystack verification
      if (order.paymentMethod === 'card_paystack' && process.env.PAYSTACK_SECRET_KEY && !order.isTestOrder) {
        const resp = await fetch(
          `https://api.paystack.co/transaction/verify/${encodeURIComponent(order.providerRef)}`,
          { headers: { Authorization: `Bearer ${process.env.PAYSTACK_SECRET_KEY}` } }
        );
        if (resp.ok) {
          const data = (await resp.json()) as { data?: { status?: string; amount?: number } };
          if (data.data?.status === 'success') {
            verified = true;
            order.isTestOrder = false;
          }
        }
      }

      // Staging / Preview test-order verification requires cryptographic initiationSig issued by server
      if (!verified && order.isTestOrder && confirmTestOrder && initiationSig) {
        if (verifyHmac(`${order.orderCode}:${order.totalAmount}:${order.currency}`, initiationSig)) {
          verified = true;
        }
      }

      if (!verified) {
        res.status(402).json({
          verified: false,
          error: 'Payment has not been settled by the gateway yet.',
          paymentStatus: order.paymentStatus,
        });
        return;
      }

      order.paymentStatus = 'paid';
      order.feeAmount = order.isTestOrder ? 0 : Math.round(order.totalAmount * 0.035 * 100) / 100;
      order.netAmount = Math.max(0, Math.round((order.totalAmount - order.feeAmount) * 100) / 100);
      order.updatedAt = new Date().toISOString();

      const createdEntitlements: LedgerEntitlement[] = [];
      for (const item of order.items) {
        const ent: LedgerEntitlement = {
          id: `ent_${crypto.randomBytes(8).toString('hex')}`,
          orderCode: order.orderCode,
          customerEmail: order.customerEmail,
          productId: item.productId,
          productTitle: item.title,
          assetKey: item.assetKey,
          downloadsUsed: 0,
          downloadLimit: item.downloadLimit,
          active: true,
          createdAt: new Date().toISOString(),
        };
        ledger.entitlements.push(ent);
        createdEntitlements.push(ent);
      }

      saveLedger(ledger);

      const receiptProof = signHmac(`PAID:${order.orderCode}:${order.totalAmount}:${order.currency}`);
      res.json({ verified: true, order, entitlements: createdEntitlements, receiptProof });
    } catch (err) {
      res.status(500).json({ error: err instanceof Error ? err.message : 'Payment verification failed' });
    }
  });

  // ---------------------------------------------------------
  // Signed Payment Webhook Endpoints
  // ---------------------------------------------------------
  app.post('/api/payments/webhook/:provider', (req: Request & { rawBody?: Buffer }, res) => {
    const provider = req.params.provider;
    const rawBody = req.rawBody || Buffer.from(JSON.stringify(req.body || {}));

    if (provider === 'paystack') {
      const secret = process.env.PAYSTACK_SECRET_KEY;
      const sig = req.headers['x-paystack-signature'];
      if (!secret || typeof sig !== 'string') {
        res.status(401).json({ error: 'Missing Paystack signature or secret' });
        return;
      }
      const computed = crypto.createHmac('sha512', secret).update(rawBody).digest('hex');
      const a = Buffer.from(computed, 'hex');
      const b = Buffer.from(sig, 'hex');
      if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) {
        res.status(401).json({ error: 'Invalid Paystack webhook signature' });
        return;
      }
      const event = req.body as { event?: string; data?: { reference?: string } };
      if (event.event === 'charge.success' && event.data?.reference) {
        const ledger = loadLedger();
        const order = ledger.orders.find((o) => o.orderCode === event.data!.reference);
        if (order && order.paymentStatus !== 'paid') {
          order.paymentStatus = 'paid';
          order.isTestOrder = false;
          order.updatedAt = new Date().toISOString();
          saveLedger(ledger);
        }
      }
      res.json({ received: true });
      return;
    }

    if (provider === 'stripe') {
      const secret = process.env.STRIPE_WEBHOOK_SECRET;
      const sigHeader = req.headers['stripe-signature'];
      if (!secret || typeof sigHeader !== 'string') {
        res.status(401).json({ error: 'Missing Stripe signature or webhook secret' });
        return;
      }
      const parts = Object.fromEntries(sigHeader.split(',').map((p) => p.split('=')));
      if (!parts.t || !parts.v1) {
        res.status(401).json({ error: 'Malformed Stripe signature header' });
        return;
      }
      const signedPayload = `${parts.t}.${rawBody.toString('utf8')}`;
      const expected = crypto.createHmac('sha256', secret).update(signedPayload).digest('hex');
      const a = Buffer.from(expected, 'hex');
      const b = Buffer.from(parts.v1, 'hex');
      if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) {
        res.status(401).json({ error: 'Invalid Stripe webhook signature' });
        return;
      }
      res.json({ received: true });
      return;
    }

    if (provider === 'mpesa') {
      const mpesaWebhookSecret = process.env.MPESA_WEBHOOK_SECRET;
      if (mpesaWebhookSecret) {
        const providedSecret = String(
          req.query.token || req.headers['x-mpesa-webhook-secret'] || ''
        );
        const expectedBuf = crypto.createHash('sha256').update(mpesaWebhookSecret).digest();
        const providedBuf = crypto.createHash('sha256').update(providedSecret).digest();
        if (!providedSecret || !crypto.timingSafeEqual(expectedBuf, providedBuf)) {
          res.status(401).json({ error: 'Invalid M-Pesa webhook token' });
          return;
        }
      } else if (!getGatewayStatus().mpesa) {
        res.status(401).json({ error: 'M-Pesa gateway is not configured' });
        return;
      }

      const stkCallback = (req.body as { Body?: { stkCallback?: { CheckoutRequestID?: string; ResultCode?: number } } })
        ?.Body?.stkCallback;
      if (stkCallback?.CheckoutRequestID && stkCallback.ResultCode === 0) {
        const ledger = loadLedger();
        const order = ledger.orders.find(
          (o) =>
            o.providerRef === stkCallback.CheckoutRequestID &&
            o.paymentMethod === 'mpesa' &&
            !o.isTestOrder
        );
        if (order && order.paymentStatus !== 'paid') {
          order.paymentStatus = 'paid';
          order.updatedAt = new Date().toISOString();
          saveLedger(ledger);
        }
      }
      res.json({ ResultCode: 0, ResultDesc: 'Accepted' });
      return;
    }

    res.status(404).json({ error: 'Unknown payment provider' });
  });

  // ---------------------------------------------------------
  // Email-Based Order Lookup & Signed Expiring Download Delivery
  // ---------------------------------------------------------
  app.post('/api/downloads/lookup', (req, res) => {
    try {
      const { orderCode, email } = req.body as { orderCode?: string; email?: string };
      const cleanCode = safeId(orderCode);
      const cleanEmail = String(email || '').trim().toLowerCase();
      if (!cleanEmail) {
        res.status(400).json({ error: 'Order email is required' });
        return;
      }
      const ledger = loadLedger();
      const order = ledger.orders.find(
        (o) => o.orderCode === cleanCode && o.customerEmail === cleanEmail
      );
      if (!order) {
        res.status(404).json({ error: 'No matching order found for that order code and email' });
        return;
      }
      const entitlements = ledger.entitlements
        .filter((e) => e.orderCode === cleanCode)
        .map((e) => ({
          ...e,
          availableFormats: (ledger.uploadedAssets[e.assetKey] || []).map((a) => a.format),
        }));
      res.json({ order, entitlements });
    } catch (err) {
      res.status(400).json({ error: err instanceof Error ? err.message : 'Lookup failed' });
    }
  });

  app.post('/api/downloads/token', (req, res) => {
    try {
      const { entitlementId, orderCode, email, format } = req.body as {
        entitlementId?: string;
        orderCode?: string;
        email?: string;
        format?: 'mp3' | 'wav';
      };
      const cleanEntId = safeId(entitlementId);
      const cleanCode = safeId(orderCode);
      const cleanEmail = String(email || '').trim().toLowerCase();
      const fmt: 'mp3' | 'wav' = format === 'wav' ? 'wav' : 'mp3';

      const ledger = loadLedger();
      const order = ledger.orders.find(
        (o) => o.orderCode === cleanCode && o.customerEmail === cleanEmail && o.paymentStatus === 'paid'
      );
      if (!order) {
        res.status(403).json({ error: 'Paid order verification required' });
        return;
      }

      const entitlement = ledger.entitlements.find(
        (e) => e.id === cleanEntId && e.orderCode === cleanCode && e.active
      );
      if (!entitlement) {
        res.status(403).json({ error: 'Entitlement not active' });
        return;
      }
      if (entitlement.downloadsUsed >= entitlement.downloadLimit) {
        res.status(403).json({ error: 'Download limit reached for this entitlement' });
        return;
      }

      const assets = ledger.uploadedAssets[entitlement.assetKey] || [];
      const matchingAsset = assets.find((a) => a.format === fmt) || assets[0];
      if (!matchingAsset) {
        res.status(404).json({
          error:
            'Master audio file has not yet been uploaded to private storage by EWOTON management. Please contact support with your order code.',
        });
        return;
      }

      const expiresAt = Date.now() + 15 * 60 * 1000;
      const payload = `${entitlement.id}:${entitlement.assetKey}:${matchingAsset.format}:${expiresAt}`;
      const sig = signHmac(payload);
      const token = Buffer.from(`${payload}:${sig}`, 'utf8').toString('base64url');

      res.json({
        downloadUrl: `/api/downloads/file?token=${encodeURIComponent(token)}`,
        expiresAt,
        format: matchingAsset.format,
      });
    } catch (err) {
      res.status(400).json({ error: err instanceof Error ? err.message : 'Token generation failed' });
    }
  });

  app.get('/api/downloads/file', (req, res) => {
    try {
      const tokenRaw = String(req.query.token || '');
      const decoded = Buffer.from(tokenRaw, 'base64url').toString('utf8');
      const [entitlementId, assetKey, format, expiresStr, sig] = decoded.split(':');
      if (!entitlementId || !assetKey || !format || !expiresStr || !sig) {
        res.status(403).json({ error: 'Invalid download token' });
        return;
      }
      if (Number(expiresStr) < Date.now()) {
        res.status(403).json({ error: 'Download link has expired. Request a new link from your order portal.' });
        return;
      }
      const payload = `${entitlementId}:${assetKey}:${format}:${expiresStr}`;
      if (!verifyHmac(payload, sig)) {
        res.status(403).json({ error: 'Invalid download signature' });
        return;
      }

      const ledger = loadLedger();
      const entitlement = ledger.entitlements.find((e) => e.id === entitlementId && e.active);
      if (!entitlement || entitlement.downloadsUsed >= entitlement.downloadLimit) {
        res.status(403).json({ error: 'Download limit exceeded or entitlement revoked' });
        return;
      }

      const assets = ledger.uploadedAssets[assetKey] || [];
      const asset = assets.find((a) => a.format === format);
      if (!asset) {
        res.status(404).json({ error: 'Protected master audio file not found' });
        return;
      }

      const resolvedPath = path.resolve(PRIVATE_AUDIO_DIR, asset.filename);
      if (!resolvedPath.startsWith(PRIVATE_AUDIO_DIR + path.sep) || !fs.existsSync(resolvedPath)) {
        res.status(404).json({ error: 'Protected audio file missing' });
        return;
      }

      entitlement.downloadsUsed += 1;
      ledger.downloadLogs.unshift({
        id: `dl_${crypto.randomBytes(6).toString('hex')}`,
        entitlementId: entitlement.id,
        orderCode: entitlement.orderCode,
        format: asset.format,
        createdAt: new Date().toISOString(),
      });
      saveLedger(ledger);

      res.download(resolvedPath, `EWOTON_${assetKey}.${asset.format}`);
    } catch {
      res.status(403).json({ error: 'Download denied' });
    }
  });

  // ---------------------------------------------------------
  // Protected Admin API Endpoints (Firebase ID Token + Staff RBAC Verified)
  // ---------------------------------------------------------
  app.get(
    '/api/admin/commerce-summary',
    requireStaffRoles(['super_admin', 'artist_editor', 'manager', 'analyst']),
    (_req, res) => {
      const ledger = loadLedger();
      res.json({
        orders: ledger.orders,
        entitlements: ledger.entitlements,
        downloadLogs: ledger.downloadLogs,
        uploadedAssets: ledger.uploadedAssets,
        gateways: getGatewayStatus(),
      });
    }
  );

  app.post(
    '/api/admin/upload-audio',
    requireStaffRoles(['super_admin', 'artist_editor', 'manager']),
    (req: AuthenticatedRequest, res) => {
      try {
        const { assetKey, format, base64Data } = req.body as {
          assetKey?: string;
          format?: 'mp3' | 'wav';
          base64Data?: string;
        };
        const cleanKey = safeId(assetKey);
        const fmt: 'mp3' | 'wav' = format === 'wav' ? 'wav' : 'mp3';
        if (!base64Data || typeof base64Data !== 'string') {
          res.status(400).json({ error: 'Audio file data required' });
          return;
        }
        const cleanBase64 = base64Data.includes(',') ? base64Data.split(',')[1] : base64Data;
        const buf = Buffer.from(cleanBase64, 'base64');
        if (buf.length === 0 || buf.length > 12 * 1024 * 1024) {
          res.status(400).json({ error: 'Audio file must be between 1 byte and 12MB' });
          return;
        }

        const filename = `${cleanKey}_${Date.now()}.${fmt}`;
        const destPath = path.resolve(PRIVATE_AUDIO_DIR, filename);
        if (!destPath.startsWith(PRIVATE_AUDIO_DIR + path.sep)) {
          res.status(400).json({ error: 'Invalid storage path' });
          return;
        }
        fs.writeFileSync(destPath, buf);

        const ledger = loadLedger();
        const existingList = (ledger.uploadedAssets[cleanKey] || []).filter((a) => a.format !== fmt);
        existingList.push({
          filename,
          format: fmt,
          sizeBytes: buf.length,
          uploadedAt: new Date().toISOString(),
        });
        ledger.uploadedAssets[cleanKey] = existingList;
        saveLedger(ledger);

        res.json({
          success: true,
          assetKey: cleanKey,
          format: fmt,
          sizeBytes: buf.length,
          uploadedBy: req.firebaseUser?.email || BOOTSTRAP_ADMIN_EMAIL,
        });
      } catch (err) {
        res.status(400).json({ error: err instanceof Error ? err.message : 'Upload failed' });
      }
    }
  );

  app.post(
    '/api/admin/upload-media',
    requireStaffRoles(['super_admin', 'artist_editor', 'manager']),
    (req, res) => {
      try {
        const { slug, mimeType, base64Data } = req.body as {
          slug?: string;
          mimeType?: string;
          base64Data?: string;
        };
        const cleanSlug = safeId(slug || `media_${Date.now()}`);
        const allowedMimes: Record<string, string> = {
          'image/jpeg': 'jpg',
          'image/png': 'png',
          'image/webp': 'webp',
        };
        const ext = mimeType ? allowedMimes[mimeType] : undefined;
        if (!ext || !base64Data) {
          res.status(400).json({ error: 'Supported image types: JPEG, PNG, WEBP' });
          return;
        }
        const cleanBase64 = base64Data.includes(',') ? base64Data.split(',')[1] : base64Data;
        const buf = Buffer.from(cleanBase64, 'base64');
        if (buf.length === 0 || buf.length > 8 * 1024 * 1024) {
          res.status(400).json({ error: 'Image must be under 8MB' });
          return;
        }
        const filename = `${cleanSlug}_${Date.now()}.${ext}`;
        const destPath = path.resolve(PUBLIC_MEDIA_DIR, filename);
        if (!destPath.startsWith(PUBLIC_MEDIA_DIR + path.sep)) {
          res.status(400).json({ error: 'Invalid media path' });
          return;
        }
        fs.writeFileSync(destPath, buf);
        res.json({ url: `/media/${filename}` });
      } catch (err) {
        res.status(400).json({ error: err instanceof Error ? err.message : 'Media upload failed' });
      }
    }
  );

  app.post(
    '/api/admin/refund',
    requireStaffRoles(['super_admin', 'manager']),
    async (req, res) => {
      try {
        const { orderCode } = req.body as { orderCode?: string };
        const cleanCode = safeId(orderCode);
        const ledger = loadLedger();
        const order = ledger.orders.find((o) => o.orderCode === cleanCode);
        if (!order) {
          res.status(404).json({ error: 'Order not found' });
          return;
        }
        if (order.paymentStatus !== 'paid') {
          res.status(400).json({ error: 'Only paid orders can be refunded' });
          return;
        }

        // Live Paystack refund if live order & secret configured
        if (!order.isTestOrder && order.paymentMethod === 'card_paystack' && process.env.PAYSTACK_SECRET_KEY) {
          await fetch('https://api.paystack.co/refund', {
            method: 'POST',
            headers: {
              Authorization: `Bearer ${process.env.PAYSTACK_SECRET_KEY}`,
              'Content-Type': 'application/json',
            },
            body: JSON.stringify({ transaction: order.providerRef }),
          });
        }

        order.paymentStatus = 'refunded';
        order.updatedAt = new Date().toISOString();
        ledger.entitlements.forEach((e) => {
          if (e.orderCode === order.orderCode) {
            e.active = false;
          }
        });
        saveLedger(ledger);
        res.json({ refunded: true, order });
      } catch (err) {
        res.status(500).json({ error: err instanceof Error ? err.message : 'Refund failed' });
      }
    }
  );

  app.get(
    '/api/admin/orders/export',
    requireStaffRoles(['super_admin', 'manager', 'analyst']),
    (_req, res) => {
      const ledger = loadLedger();
      const sanitizeCsvCell = (val: string) => {
        const safe = /^[=+\-@\t\r]/.test(val) ? `'${val}` : val;
        return `"${safe.replace(/"/g, '""')}"`;
      };
      const header = 'orderCode,customerName,customerEmail,currency,totalAmount,netAmount,paymentMethod,paymentStatus,isTestOrder,createdAt';
      const rows = ledger.orders.map((o) =>
        [
          o.orderCode,
          sanitizeCsvCell(o.customerName),
          sanitizeCsvCell(o.customerEmail),
          o.currency,
          o.totalAmount,
          o.netAmount,
          o.paymentMethod,
          o.paymentStatus,
          o.isTestOrder,
          o.createdAt,
        ].join(',')
      );
      res.setHeader('Content-Type', 'text/csv');
      res.setHeader('Content-Disposition', 'attachment; filename="ewoton-orders.csv"');
      res.send([header, ...rows].join('\n'));
    }
  );

  // ---------------------------------------------------------
  // Vite Middleware (dev) or Static Dist Serving (prod)
  // ---------------------------------------------------------
  if (process.env.NODE_ENV !== 'production') {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(ROOT_DIR, 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.resolve(distDir, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`EWOTON Platform listening on http://localhost:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
