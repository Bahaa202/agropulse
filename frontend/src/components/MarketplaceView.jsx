import { useEffect, useState } from 'react';
import { ShoppingBag, Truck, CheckCircle2, Percent } from 'lucide-react';
import { fetchMarketplace } from '../data/api';

export default function MarketplaceView({ locale, farm, role }) {
  const ar = locale === 'ar';
  const [data, setData] = useState({ suppliers: [], products: [], orders: [], ledger: [], summary: {} });
  const [cart, setCart] = useState([]);
  const [address, setAddress] = useState('طريق الإسماعيلية - سيناء، الكيلو 42، مزرعة 26 فدان');
  const [submitted, setSubmitted] = useState(null);

  useEffect(() => {
    fetchMarketplace().then(setData);
  }, []);

  const addToCart = (p) => {
    setCart((prev) => {
      const ex = prev.find((x) => x.sku === p.sku);
      if (ex) return prev.map((x) => (x.sku === p.sku ? { ...x, qty: x.qty + 1 } : x));
      return [...prev, { ...p, qty: 1 }];
    });
  };

  const subtotal = cart.reduce((s, i) => s + Number(i.partner_price_egp) * i.qty, 0);
  const marketTotal = cart.reduce((s, i) => s + Number(i.market_price_egp) * i.qty, 0);
  const savings = marketTotal - subtotal;
  const estCommission = cart.reduce((s, i) => s + Number(i.partner_price_egp) * i.qty * Number(i.commission_rate || 0.06), 0);

  const placeOrder = () => {
    if (!cart.length) return;
    const ord = {
      id: `ord-${Date.now()}`,
      order_code: `MADR-2026-${Math.floor(1000 + Math.random() * 9000)}`,
      supplier_name_ar: cart[0].supplier_name_ar,
      subtotal_egp: subtotal,
      market_total_egp: marketTotal,
      savings_egp: savings,
      commission_egp: Math.round(estCommission * 100) / 100,
      commission_rate: cart[0].commission_rate || 0.06,
      delivery_address: address,
      status: 'requested',
    };
    setData((d) => ({ ...d, orders: [ord, ...d.orders] }));
    setCart([]);
    setSubmitted(ord.order_code);
  };

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-4">
        <section className="xl:col-span-8 bg-slate-900 border border-slate-800 rounded-2xl p-4 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2 text-emerald-400 font-bold">
              <ShoppingBag size={18} />
              <h3>{ar ? 'سوق المدخلات المغلق — أسعار مخفّضة مباشرة من المصنع' : 'Closed-Loop Input Marketplace'}</h3>
            </div>
            <span className="text-[11px] bg-emerald-500/15 text-emerald-300 px-3 py-1 rounded-full">{ar ? 'عمولة الموردين: 3% – 8%' : 'Supplier Commission: 3%–8%'}</span>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {data.products.map((p) => {
              const disc = Math.round(((Number(p.market_price_egp) - Number(p.partner_price_egp)) / Number(p.market_price_egp)) * 100);
              return (
                <div key={p.sku} className="bg-slate-800/50 border border-slate-700 rounded-xl p-3 flex flex-col justify-between gap-2 text-xs">
                  <div>
                    <div className="flex items-start justify-between gap-2">
                      <span className="font-bold text-white text-sm">{ar ? p.name_ar : p.name}</span>
                      <span className="shrink-0 bg-amber-500/20 text-amber-300 px-2 py-0.5 rounded-full font-bold">-{disc}%</span>
                    </div>
                    <div className="text-slate-400 mt-1">{p.supplier_name_ar}</div>
                  </div>
                  <div className="flex items-center justify-between pt-2 border-t border-slate-700/70">
                    <div>
                      <span className="text-emerald-400 font-black text-sm">{Number(p.partner_price_egp).toLocaleString()} {ar ? 'ج.م' : 'EGP'}</span>
                      <span className="line-through text-slate-500 text-[11px] ms-2">{Number(p.market_price_egp).toLocaleString()}</span>
                    </div>
                    <button onClick={() => addToCart(p)} className="bg-emerald-600 hover:bg-emerald-500 text-white px-3 py-1.5 rounded-lg font-semibold">
                      {ar ? '+ أضف للطلب' : '+ Add'}
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </section>

        <section className="xl:col-span-4 space-y-4">
          <div className="bg-slate-900 border border-slate-800 rounded-2xl p-4 space-y-3 text-xs">
            <div className="flex items-center gap-2 font-bold text-white text-sm"><Truck size={16} className="text-sky-400" />{ar ? `طلب توصيل إلى ${farm?.name_ar}` : 'Farm-Gate Delivery Request'}</div>
            {submitted && (
              <div className="flex items-center gap-2 bg-emerald-500/15 border border-emerald-500/30 text-emerald-300 p-2.5 rounded-lg">
                <CheckCircle2 size={15} /><span>{ar ? `تم تسجيل الطلب رقم ${submitted}` : `Order ${submitted} submitted`}</span>
              </div>
            )}
            {cart.length === 0 ? (
              <p className="text-slate-400">{ar ? 'اختر الأصناف من الكتالوج لحساب التوفير عن سعر السوق.' : 'Select inputs from the catalog to compute bundle savings.'}</p>
            ) : (
              <div className="space-y-2">
                {cart.map((i) => (
                  <div key={i.sku} className="flex justify-between items-center bg-slate-800/70 p-2 rounded-lg">
                    <span>{i.qty}× {ar ? i.name_ar : i.name}</span>
                    <b>{(i.qty * i.partner_price_egp).toLocaleString()}</b>
                  </div>
                ))}
                <div className="pt-2 border-t border-slate-700 space-y-1">
                  <div className="flex justify-between"><span>{ar ? 'سعر السوق:' : 'Market price:'}</span><span className="line-through text-slate-400">{marketTotal.toLocaleString()} {ar ? 'ج.م' : 'EGP'}</span></div>
                  <div className="flex justify-between text-sm font-bold text-white"><span>{ar ? 'سعر مدار المخفّض:' : 'Partner total:'}</span><span className="text-emerald-400">{subtotal.toLocaleString()} {ar ? 'ج.م' : 'EGP'}</span></div>
                  <div className="flex justify-between text-amber-300 font-semibold"><span>{ar ? 'وفّرت:' : 'You save:'}</span><span>{savings.toLocaleString()} {ar ? 'ج.م' : 'EGP'}</span></div>
                </div>
                <input value={address} onChange={(e) => setAddress(e.target.value)} className="w-full bg-slate-800 border border-slate-700 rounded-lg px-3 py-2 text-white" />
                <button onClick={placeOrder} className="w-full bg-emerald-600 hover:bg-emerald-500 text-white font-semibold py-2.5 rounded-xl">{ar ? 'تأكيد طلب التوصيل للمزرعة' : 'Confirm Delivery Request'}</button>
              </div>
            )}
          </div>

          {(role === 'supplier' || role === 'admin') && (
            <div className="bg-slate-900 border border-slate-800 rounded-2xl p-4 space-y-2 text-xs">
              <div className="flex items-center gap-2 font-bold text-amber-400"><Percent size={15} />{ar ? 'دفتر عمولات الموردين (3%–8%)' : 'Supplier Commission Ledger'}</div>
              {data.ledger.map((l) => (
                <div key={l.supplier_name_ar} className="bg-slate-800/60 p-2.5 rounded-lg flex justify-between items-center">
                  <div>
                    <div className="font-semibold text-white">{l.supplier_name_ar}</div>
                    <div className="text-slate-400">{Math.round(Number(l.commission_rate) * 1000) / 10}% · {l.orders_count} {ar ? 'طلبات' : 'orders'}</div>
                  </div>
                  <b className="text-emerald-400">{Number(l.commission_egp).toLocaleString()} {ar ? 'ج.م' : 'EGP'}</b>
                </div>
              ))}
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
