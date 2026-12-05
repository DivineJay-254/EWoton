import React from 'react';
import { useNavigate } from 'react-router-dom';
import { Minus, Plus, Trash2, X } from 'lucide-react';
import { usePlatform } from '../context/PlatformContext';
import { CurrencyCode } from '../types/ewoton';
import { EditorialMedia } from './EditorialMedia';

export const CartDrawer: React.FC = () => {
  const navigate = useNavigate();
  const {
    cart,
    cartDrawerOpen,
    setCartDrawerOpen,
    currency,
    setCurrency,
    formatPrice,
    updateCartQty,
    removeFromCart,
  } = usePlatform();

  if (!cartDrawerOpen) return null;

  const subtotal = cart.reduce(
    (sum, item) => sum + (item.product.prices[currency] ?? item.product.prices.KES) * item.quantity,
    0
  );

  const formattedSubtotal =
    currency === 'KES'
      ? `KSh ${subtotal.toLocaleString()}`
      : currency === 'USD'
        ? `$${subtotal.toFixed(2)}`
        : currency === 'GBP'
          ? `£${subtotal.toFixed(2)}`
          : `€${subtotal.toFixed(2)}`;

  return (
    <div className="fixed inset-0 z-50 flex justify-end" role="dialog" aria-label="Shopping Bag">
      <div
        className="fixed inset-0 bg-black/75 backdrop-blur-sm"
        onClick={() => setCartDrawerOpen(false)}
      />
      <aside className="relative z-10 w-full max-w-md bg-[#171717] border-l border-[#57504A]/40 h-full flex flex-col justify-between p-6 overflow-y-auto">
        <div className="space-y-6">
          <div className="flex items-center justify-between border-b border-[#57504A]/30 pb-4">
            <div>
              <p className="text-xs uppercase tracking-[0.2em] text-[#A88B62]">EWOTON Store</p>
              <h2 className="font-serif text-2xl text-[#F1EEE8]">Digital Bag</h2>
            </div>
            <button
              type="button"
              onClick={() => setCartDrawerOpen(false)}
              aria-label="Close bag"
              className="p-2 text-[#F1EEE8]/70 hover:text-[#F1EEE8]"
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          {/* Currency Selector */}
          <div className="flex items-center justify-between">
            <span className="text-xs uppercase tracking-[0.16em] text-[#F1EEE8]/60">
              Checkout Currency
            </span>
            <div className="flex items-center gap-1 border border-[#57504A]/40 p-1">
              {(['KES', 'USD', 'GBP', 'EUR'] as CurrencyCode[]).map((code) => (
                <button
                  key={code}
                  type="button"
                  onClick={() => setCurrency(code)}
                  className={`px-2.5 py-1 text-xs font-mono transition-colors ${
                    currency === code
                      ? 'bg-[#A88B62] text-[#090909] font-medium'
                      : 'text-[#F1EEE8]/70 hover:text-[#F1EEE8]'
                  }`}
                >
                  {code}
                </button>
              ))}
            </div>
          </div>

          {cart.length === 0 ? (
            <div className="py-16 text-center space-y-4">
              <p className="font-serif text-2xl text-[#F1EEE8]/80">Your digital bag is empty.</p>
              <p className="text-sm text-[#F1EEE8]/55">
                Explore singles, full albums, and lossless bundles in the EWOTON Digital Store.
              </p>
              <button
                type="button"
                onClick={() => {
                  setCartDrawerOpen(false);
                  navigate('/store');
                }}
                className="px-5 py-2.5 border border-[#A88B62] text-xs uppercase tracking-[0.18em] text-[#A88B62] hover:bg-[#A88B62] hover:text-[#090909] transition-colors"
              >
                Browse Music Store
              </button>
            </div>
          ) : (
            <div className="space-y-4">
              {cart.map(({ product, quantity }) => (
                <div
                  key={product.id}
                  className="flex gap-4 pb-4 border-b border-[#57504A]/25"
                >
                  <EditorialMedia
                    src={product.artworkUrl}
                    alt={product.title}
                    title={product.title}
                    aspectClass="w-16 h-16 shrink-0"
                  />
                  <div className="flex-1 min-w-0 space-y-1.5">
                    <p className="text-sm text-[#F1EEE8] font-medium truncate">{product.title}</p>
                    <p className="text-xs text-[#F1EEE8]/55">
                      {product.formats.join(' / ')} · {formatPrice(product.prices)}
                    </p>
                    <div className="flex items-center justify-between pt-1">
                      <div className="inline-flex items-center border border-[#57504A]/40">
                        <button
                          type="button"
                          onClick={() => updateCartQty(product.id, quantity - 1)}
                          aria-label="Decrease quantity"
                          className="p-1.5 text-[#F1EEE8]/75 hover:text-[#F1EEE8]"
                        >
                          <Minus className="w-3 h-3" />
                        </button>
                        <span className="px-3 text-xs font-mono tabular-nums">{quantity}</span>
                        <button
                          type="button"
                          onClick={() => updateCartQty(product.id, quantity + 1)}
                          aria-label="Increase quantity"
                          className="p-1.5 text-[#F1EEE8]/75 hover:text-[#F1EEE8]"
                        >
                          <Plus className="w-3 h-3" />
                        </button>
                      </div>
                      <button
                        type="button"
                        onClick={() => removeFromCart(product.id)}
                        aria-label={`Remove ${product.title}`}
                        className="p-1.5 text-[#F1EEE8]/45 hover:text-[#F1EEE8]"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        {cart.length > 0 && (
          <div className="pt-6 border-t border-[#57504A]/30 space-y-4">
            <div className="flex items-center justify-between">
              <span className="text-xs uppercase tracking-[0.18em] text-[#F1EEE8]/65">
                Subtotal ({currency})
              </span>
              <span className="text-lg font-mono tabular-nums text-[#F1EEE8]">
                {formattedSubtotal}
              </span>
            </div>
            <button
              type="button"
              onClick={() => {
                setCartDrawerOpen(false);
                navigate('/store?checkout=1');
              }}
              className="w-full py-3.5 bg-[#A88B62] text-[#090909] text-xs uppercase tracking-[0.2em] font-semibold hover:bg-[#F1EEE8] transition-colors"
            >
              Proceed to Checkout
            </button>
          </div>
        )}
      </aside>
    </div>
  );
};
