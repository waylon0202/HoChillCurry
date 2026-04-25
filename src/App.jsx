import React, { useState, useEffect, useMemo } from 'react';
import { 
  Utensils, ClipboardList, Megaphone, 
  CheckCircle2, Clock, User, ShoppingCart, X, Loader2
} from 'lucide-react';

/**
 * --- 系統設定區 ---
 * 請將您在 Supabase 取得的資訊填入下方
 */
const SUPABASE_URL = ""; 
const SUPABASE_ANON_KEY = ""; 

// 菜單配置
const MENU_ITEMS = [
  { id: '1', name: '雞蛋', price: 15 },
  { id: '2', name: '豬蛋', price: 20 },
  { id: '3', name: '牛蛋', price: 25 },
  { id: '4', name: '雞不蛋', price: 12 },
  { id: '5', name: '豬不蛋', price: 18 },
  { id: '6', name: '牛不蛋', price: 22 },
  { id: '7', name: '純的', price: 10 },
];

export default function App() {
  const [view, setView] = useState('order'); // order, kitchen, announcement
  const [orders, setOrders] = useState([]);
  const [loading, setLoading] = useState(true);
  const [supabase, setSupabase] = useState(null);

  // 1. 動態載入 Supabase SDK (解決路徑解析問題)
  useEffect(() => {
    const initSupabase = () => {
      if (window.supabase) {
        const client = window.supabase.createClient(SUPABASE_URL, SUPABASE_ANON_KEY);
        setSupabase(client);
        return;
      }
      const script = document.createElement('script');
      script.src = 'https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2';
      script.async = true;
      script.onload = () => {
        if (SUPABASE_URL && SUPABASE_ANON_KEY) {
          const client = window.supabase.createClient(SUPABASE_URL, SUPABASE_ANON_KEY);
          setSupabase(client);
        } else {
          setLoading(false);
        }
      };
      document.head.appendChild(script);
    };
    initSupabase();
  }, []);

  // 2. 獲取初始數據並訂閱 Real-time 更新
  useEffect(() => {
    if (!supabase) return;

    const fetchInitialOrders = async () => {
      const { data, error } = await supabase
        .from('orders')
        .select('*')
        .order('created_at', { ascending: true });
      
      if (!error) {
        setOrders(data || []);
      }
      setLoading(false);
    };

    fetchInitialOrders();

    // 訂閱資料表變動
    const channel = supabase
      .channel('schema-db-changes')
      .on('postgres_changes', { event: '*', table: 'orders' }, (payload) => {
        if (payload.eventType === 'INSERT') {
          setOrders(prev => [...prev, payload.new]);
        } else if (payload.eventType === 'UPDATE') {
          setOrders(prev => prev.map(o => o.id === payload.new.id ? payload.new : o));
        } else if (payload.eventType === 'DELETE') {
          setOrders(prev => prev.filter(o => o.id !== payload.old.id));
        }
      })
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, [supabase]);

  // 工具：渲染主視圖
  const renderContent = () => {
    if (!SUPABASE_URL || !SUPABASE_ANON_KEY) {
      return (
        <div className="flex flex-col items-center justify-center h-[60vh] text-slate-500">
          <div className="bg-white p-8 rounded-3xl shadow-xl border border-slate-100 text-center max-w-md">
            <div className="bg-orange-100 w-16 h-16 rounded-full flex items-center justify-center mx-auto mb-4">
              <Utensils className="text-orange-600" size={32} />
            </div>
            <h3 className="text-xl font-bold text-slate-800 mb-2">尚未連接資料庫</h3>
            <p className="text-sm leading-relaxed">請在程式碼頂部填入您的 Supabase URL 與 Anon Key。或是檢查 Vercel Environment Variables 是否設定正確。</p>
          </div>
        </div>
      );
    }

    if (loading) {
      return (
        <div className="flex flex-col items-center justify-center h-[60vh]">
          <Loader2 className="animate-spin text-orange-500 mb-4" size={48} />
          <p className="text-slate-400 font-medium tracking-widest">系統連線中...</p>
        </div>
      );
    }

    switch (view) {
      case 'order': return <OrderTerminal orders={orders} supabase={supabase} />;
      case 'kitchen': return <KitchenTerminal orders={orders} supabase={supabase} />;
      case 'announcement': return <AnnouncementTerminal orders={orders} />;
      default: return <OrderTerminal orders={orders} supabase={supabase} />;
    }
  };

  return (
    <div className="min-h-screen bg-[#f8fafc] text-slate-900 font-sans selection:bg-orange-100">
      {/* 導覽列 */}
      <nav className="bg-white/80 backdrop-blur-md border-b border-slate-200 px-6 py-3 flex justify-between items-center sticky top-0 z-50">
        <div className="flex items-center gap-3">
          <div className="bg-gradient-to-br from-orange-400 to-orange-600 p-2.5 rounded-2xl shadow-lg shadow-orange-200 text-white">
            <Utensils size={24} strokeWidth={2.5} />
          </div>
          <div>
            <h1 className="font-black text-xl tracking-tight text-slate-800">緯量餐飲 <span className="text-orange-500 font-medium">系統</span></h1>
            <div className="flex items-center gap-1.5">
              <div className="w-2 h-2 bg-green-500 rounded-full animate-pulse"></div>
              <span className="text-[10px] font-bold text-slate-400 uppercase tracking-widest">Real-time Connected</span>
            </div>
          </div>
        </div>
        
        <div className="flex bg-slate-100 p-1 rounded-2xl border border-slate-200">
          <NavBtn active={view === 'order'} onClick={() => setView('order')} icon={<ShoppingCart size={18}/>} label="點餐" />
          <NavBtn active={view === 'kitchen'} onClick={() => setView('kitchen')} icon={<ClipboardList size={18}/>} label="廚房" />
          <NavBtn active={view === 'announcement'} onClick={() => setView('announcement')} icon={<Megaphone size={18}/>} label="公告" />
        </div>
      </nav>

      <main className="p-6 max-w-[1600px] mx-auto">
        {renderContent()}
      </main>
    </div>
  );
}

function NavBtn({ active, onClick, icon, label }) {
  return (
    <button 
      onClick={onClick}
      className={`px-6 py-2 rounded-xl transition-all flex items-center gap-2 font-bold text-sm ${
        active ? 'bg-white text-orange-600 shadow-sm' : 'text-slate-500 hover:text-slate-700'
      }`}
    >
      {icon} {label}
    </button>
  );
}

// --- 點餐端組件 ---
function OrderTerminal({ orders, supabase }) {
  const [orderType, setOrderType] = useState('onsite'); // onsite, preorder
  const [orderNum, setOrderNum] = useState('');
  const [pickupTime, setPickupTime] = useState('12:00');
  const [cart, setCart] = useState([]);
  const [note, setNote] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const total = cart.reduce((sum, item) => sum + (item.price * item.quantity), 0);

  const addToCart = (item) => {
    setCart(prev => {
      const existing = prev.find(i => i.id === item.id);
      if (existing) return prev.map(i => i.id === item.id ? { ...i, quantity: i.quantity + 1 } : i);
      return [...prev, { ...item, quantity: 1 }];
    });
  };

  const handleOrderSubmit = async () => {
    if (cart.length === 0 || submitting) return;
    if (orderType === 'preorder' && !orderNum) {
      alert("預訂單請輸入末三碼");
      return;
    }

    setSubmitting(true);
    const finalOrderNum = orderType === 'onsite' 
      ? (orders.filter(o => o.type === 'onsite').length + 1).toString().padStart(2, '0')
      : orderNum;

    const { error } = await supabase.from('orders').insert([{
      orderNum: finalOrderNum,
      type: orderType,
      pickupTime: orderType === 'preorder' ? pickupTime : null,
      items: cart,
      note: note,
      status: 'preparing'
    }]);

    if (!error) {
      setCart([]); setOrderNum(''); setNote('');
    }
    setSubmitting(false);
  };

  const deleteOrder = async (id) => {
    await supabase.from('orders').delete().eq('id', id);
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 animate-in fade-in duration-500">
      {/* 左：點餐控制區 */}
      <div className="lg:col-span-8 space-y-6">
        <div className="bg-white p-2 rounded-[2rem] shadow-sm border border-slate-200 flex gap-2">
          <button 
            onClick={() => setOrderType('onsite')} 
            className={`flex-1 py-4 rounded-[1.6rem] font-black text-lg transition-all ${orderType === 'onsite' ? 'bg-orange-500 text-white shadow-lg shadow-orange-200' : 'text-slate-400 hover:bg-slate-50'}`}
          >
            現場點餐 ONSITE
          </button>
          <button 
            onClick={() => setOrderType('preorder')} 
            className={`flex-1 py-4 rounded-[1.6rem] font-black text-lg transition-all ${orderType === 'preorder' ? 'bg-blue-600 text-white shadow-lg shadow-blue-200' : 'text-slate-400 hover:bg-slate-50'}`}
          >
            預訂取餐 PRE-ORDER
          </button>
        </div>

        <div className="bg-white p-8 rounded-[2rem] shadow-sm border border-slate-200">
          {orderType === 'preorder' && (
            <div className="grid grid-cols-2 gap-6 mb-8 animate-in slide-in-from-top-4 duration-300">
              <div className="space-y-2">
                <label className="text-xs font-black text-slate-400 uppercase tracking-widest ml-1">末三碼 Order ID</label>
                <input 
                  type="text" 
                  value={orderNum} 
                  onChange={e => setOrderNum(e.target.value)} 
                  placeholder="輸入編號" 
                  className="w-full p-4 bg-slate-50 border-2 border-slate-100 rounded-2xl focus:border-blue-500 focus:ring-0 outline-none transition-all font-mono text-xl" 
                />
              </div>
              <div className="space-y-2">
                <label className="text-xs font-black text-slate-400 uppercase tracking-widest ml-1">取餐時間 Time</label>
                <select 
                  value={pickupTime} 
                  onChange={e => setPickupTime(e.target.value)} 
                  className="w-full p-4 bg-slate-50 border-2 border-slate-100 rounded-2xl focus:border-blue-500 outline-none transition-all font-bold text-lg"
                >
                  <option>11:30</option><option>12:00</option><option>12:30</option><option>13:00</option>
                </select>
              </div>
            </div>
          )}

          <div className="grid grid-cols-2 md:grid-cols-3 gap-4 mb-8">
            {MENU_ITEMS.map(item => (
              <button 
                key={item.id} 
                onClick={() => addToCart(item)} 
                className="p-5 bg-white border-2 border-slate-100 rounded-2xl hover:border-orange-500 hover:bg-orange-50/50 transition-all text-left group active:scale-95"
              >
                <div className="font-black text-xl text-slate-800 group-hover:text-orange-600">{item.name}</div>
                <div className="text-slate-400 font-bold mt-1">${item.price}</div>
              </button>
            ))}
          </div>

          <textarea 
            placeholder="特殊需求備註 (例如：去蔥、加辣...)" 
            value={note} 
            onChange={e => setNote(e.target.value)} 
            className="w-full p-5 bg-slate-50 border-2 border-slate-100 rounded-2xl h-32 mb-8 outline-none focus:border-orange-500 transition-all resize-none font-medium" 
          />
          
          <button 
            onClick={handleOrderSubmit} 
            disabled={cart.length === 0 || submitting}
            className="w-full py-6 bg-slate-900 text-white rounded-[2rem] font-black text-2xl shadow-xl hover:bg-black disabled:bg-slate-200 disabled:text-slate-400 transition-all flex items-center justify-center gap-3"
          >
            {submitting ? <Loader2 className="animate-spin" /> : <ShoppingCart size={28} />}
            送出訂單 (${total})
          </button>
        </div>
      </div>

      {/* 右：狀態看板 */}
      <div className="lg:col-span-4 space-y-6">
        <div className="bg-slate-900 rounded-[2.5rem] p-8 shadow-2xl text-white h-full border border-slate-800 flex flex-col">
          <div className="flex justify-between items-center mb-10">
            <h3 className="text-orange-500 font-black text-2xl tracking-tighter">當前狀態 <span className="text-slate-600 font-medium ml-1">STATUS</span></h3>
            <span className="text-xs bg-slate-800 px-3 py-1 rounded-full font-mono text-slate-400">SYNCED</span>
          </div>
          
          <div className="space-y-10 flex-1 overflow-y-auto pr-2">
            <div>
              <div className="flex items-center gap-2 mb-4">
                <div className="w-1.5 h-1.5 bg-orange-500 rounded-full animate-pulse"></div>
                <p className="text-xs font-black text-slate-500 uppercase tracking-[0.2em]">準備中 Preparing</p>
              </div>
              <div className="grid grid-cols-4 gap-3">
                {orders.filter(o => o.status === 'preparing').map(o => (
                  <div key={o.id} className="bg-slate-800/50 border border-slate-700/50 text-center py-3 rounded-xl font-mono text-lg font-bold text-slate-300">
                    {o.orderNum}
                  </div>
                ))}
              </div>
            </div>

            <div>
              <div className="flex items-center gap-2 mb-4">
                <div className="w-1.5 h-1.5 bg-green-500 rounded-full"></div>
                <p className="text-xs font-black text-green-500/80 uppercase tracking-[0.2em]">可取餐 Ready</p>
              </div>
              <div className="grid grid-cols-4 gap-3">
                {orders.filter(o => o.status === 'ready').map(o => (
                  <div key={o.id} className="relative group">
                    <div className="bg-green-600 text-center py-3 rounded-xl font-mono text-lg font-black shadow-lg shadow-green-900/20">
                      {o.orderNum}
                    </div>
                    <button 
                      onClick={() => deleteOrder(o.id)} 
                      className="absolute -top-2 -right-2 bg-red-500 text-white rounded-full p-1 shadow-md opacity-0 group-hover:opacity-100 transition-opacity"
                    >
                      <X size={14} strokeWidth={3} />
                    </button>
                  </div>
                ))}
              </div>
            </div>
          </div>

          <div className="mt-8 pt-6 border-t border-slate-800 flex justify-between items-end">
             <div className="text-[10px] text-slate-600 font-black uppercase tracking-widest">緯量廚房 © 2024</div>
             <div className="text-2xl font-mono font-bold text-slate-700">
               {new Date().toLocaleTimeString([], {hour: '2-digit', minute:'2-digit'})}
             </div>
          </div>
        </div>
      </div>
    </div>
  );
}

// --- 廚房端組件 ---
function KitchenTerminal({ orders, supabase }) {
  // 後續七單統計邏輯
  const nextSevenStats = useMemo(() => {
    const preparingOrders = orders.filter(o => o.status === 'preparing');
    // 依據類型排序：現場優先，預訂依時間
    const sorted = [...preparingOrders].sort((a, b) => {
      if (a.type !== b.type) return a.type === 'onsite' ? -1 : 1;
      if (a.type === 'preorder') return (a.pickupTime || "").localeCompare(b.pickupTime || "");
      return 0;
    });

    const nextSeven = sorted.slice(0, 7);
    const stats = {};
    nextSeven.forEach(order => {
      order.items.forEach(item => {
        stats[item.name] = (stats[item.name] || 0) + item.quantity;
      });
    });
    return stats;
  }, [orders]);

  const setReady = async (id) => {
    await supabase.from('orders').update({ status: 'ready' }).eq('id', id);
  };

  return (
    <div className="flex h-[calc(100vh-130px)] gap-6 animate-in zoom-in-95 duration-500">
      {/* 訂單瀑布流 */}
      <div className="flex-1 flex flex-col gap-6 overflow-hidden">
        {/* 現場區 */}
        <div className="flex-1 bg-white rounded-3xl border border-slate-200 overflow-hidden flex flex-col shadow-sm">
          <div className="bg-orange-50 px-6 py-3 border-b border-orange-100 flex justify-between items-center">
            <h2 className="font-black text-orange-700 flex items-center gap-2 tracking-tight uppercase"><User size={20}/> Onsite 現場單</h2>
            <div className="bg-orange-500 text-white text-[10px] px-2 py-1 rounded-full font-black">
              {orders.filter(o => o.type === 'onsite' && o.status === 'preparing').length} PENDING
            </div>
          </div>
          <div className="flex-1 p-6 flex gap-6 overflow-x-auto scrollbar-hide">
            {orders.filter(o => o.type === 'onsite' && o.status === 'preparing').map(o => (
              <KitchenCard key={o.id} order={o} onFinish={setReady} />
            ))}
          </div>
        </div>

        {/* 預訂區 */}
        <div className="flex-1 bg-white rounded-3xl border border-slate-200 overflow-hidden flex flex-col shadow-sm">
          <div className="bg-blue-50 px-6 py-3 border-b border-blue-100 flex justify-between items-center">
            <h2 className="font-black text-blue-700 flex items-center gap-2 tracking-tight uppercase"><Clock size={20}/> Pre-order 預訂單</h2>
            <div className="bg-blue-600 text-white text-[10px] px-2 py-1 rounded-full font-black">
              {orders.filter(o => o.type === 'preorder' && o.status === 'preparing').length} PENDING
            </div>
          </div>
          <div className="flex-1 p-6 flex gap-6 overflow-x-auto scrollbar-hide">
            {orders.filter(o => o.type === 'preorder' && o.status === 'preparing')
              .sort((a, b) => (a.pickupTime || "").localeCompare(b.pickupTime || ""))
              .map(o => (
                <KitchenCard key={o.id} order={o} onFinish={setReady} />
              ))}
          </div>
        </div>
      </div>

      {/* 右側統計欄 */}
      <div className="w-80 bg-slate-900 text-white p-8 rounded-[2.5rem] shadow-2xl shrink-0 flex flex-col">
        <div className="mb-8">
          <h3 className="font-black text-2xl text-orange-500 tracking-tighter mb-1">備料統計</h3>
          <p className="text-[10px] text-slate-500 font-bold uppercase tracking-widest">Next 7 Orders Stats</p>
        </div>
        
        <div className="flex-1 space-y-5 overflow-y-auto pr-2">
          {Object.entries(nextSevenStats).length === 0 && (
            <div className="text-slate-600 text-sm italic py-10 text-center border-2 border-dashed border-slate-800 rounded-3xl">暫無待處理訂單</div>
          )}
          {Object.entries(nextSevenStats).map(([name, count]) => (
            <div key={name} className="flex justify-between items-center group">
              <span className="text-xl font-bold text-slate-300 group-hover:text-white transition-colors">{name}</span>
              <div className="flex items-center gap-2">
                 <span className="text-slate-600 text-xs font-black uppercase">Qty</span>
                 <span className="text-3xl font-black text-orange-500 tabular-nums">{count}</span>
              </div>
            </div>
          ))}
        </div>

        <div className="mt-10 bg-slate-800/50 p-6 rounded-3xl border border-slate-800">
           <p className="text-[10px] font-black text-slate-500 uppercase mb-2">Kitchen Status</p>
           <div className="flex justify-between items-center font-mono">
              <span className="text-green-500 text-xs font-bold underline decoration-2 underline-offset-4">CONNECTED</span>
              <span className="text-xl font-bold">{new Date().toLocaleTimeString([], {hour: '2-digit', minute:'2-digit'})}</span>
           </div>
        </div>
      </div>
    </div>
  );
}

function KitchenCard({ order, onFinish }) {
  return (
    <div className="w-64 bg-slate-50 border-2 border-slate-100 rounded-[2rem] flex flex-col shrink-0 hover:border-orange-200 hover:shadow-xl hover:shadow-orange-100/20 transition-all">
      <div className="p-4 border-b border-slate-100 flex justify-between items-center bg-white rounded-t-[2rem]">
        <span className="text-3xl font-black text-slate-800 tracking-tighter">{order.orderNum}</span>
        {order.pickupTime && (
          <div className="flex items-center gap-1 bg-blue-100 text-blue-700 px-3 py-1 rounded-full text-xs font-black">
            <Clock size={12} strokeWidth={3} /> {order.pickupTime}
          </div>
        )}
      </div>
      <div className="flex-1 p-5 space-y-3 overflow-y-auto">
        {order.items.map((it, i) => (
          <div key={i} className="flex justify-between items-center">
            <span className="text-xl font-black text-slate-700">{it.name}</span>
            <span className="text-2xl font-black text-orange-600">×{it.quantity}</span>
          </div>
        ))}
        {order.note && (
          <div className="mt-4 bg-red-50 text-red-600 p-3 rounded-2xl text-xs font-bold border border-red-100 leading-relaxed italic">
            提醒：{order.note}
          </div>
        )}
      </div>
      <button 
        onClick={() => onFinish(order.id)} 
        className="m-4 bg-slate-900 text-white py-4 rounded-2xl font-black text-lg hover:bg-orange-600 active:scale-95 transition-all shadow-lg shadow-slate-200"
      >
        完成出餐
      </button>
    </div>
  );
}

// --- 公告端組件 ---
function AnnouncementTerminal({ orders }) {
  const preparing = orders.filter(o => o.status === 'preparing');
  const ready = orders.filter(o => o.status === 'ready');

  return (
    <div className="bg-slate-900 text-white min-h-[85vh] rounded-[3rem] flex overflow-hidden shadow-[0_50px_100px_-20px_rgba(0,0,0,0.5)] border border-slate-800 animate-in fade-in zoom-in-95 duration-700">
      {/* 準備中區 */}
      <div className="flex-1 p-16 flex flex-col">
        <div className="mb-16">
          <h2 className="text-6xl font-black text-slate-700 tracking-tighter italic uppercase">準備中 <span className="text-slate-800 ml-2">Preparing</span></h2>
          <div className="h-2 w-32 bg-slate-800 mt-4 rounded-full"></div>
        </div>
        <div className="grid grid-cols-2 gap-x-12 gap-y-16">
          {preparing.map(o => (
            <div key={o.id} className="text-8xl font-mono font-black text-slate-600 animate-pulse tracking-tighter">
              {o.orderNum}
            </div>
          ))}
          {preparing.length === 0 && <div className="col-span-2 text-3xl font-bold text-slate-800 uppercase tracking-widest mt-10">Waiting for Orders...</div>}
        </div>
      </div>

      {/* 取餐區 */}
      <div className="flex-1 p-16 bg-gradient-to-br from-orange-600/10 to-transparent relative flex flex-col border-l-4 border-slate-800">
        <div className="flex justify-between items-start mb-16">
          <div>
            <h2 className="text-6xl font-black text-orange-500 tracking-tighter italic uppercase drop-shadow-2xl">請取餐 <span className="text-orange-900/50 ml-2">Pick up</span></h2>
            <div className="h-2 w-32 bg-orange-500 mt-4 rounded-full shadow-[0_0_20px_rgba(249,115,22,0.5)]"></div>
          </div>
          <div className="w-40 h-40 bg-orange-500 rounded-3xl flex items-center justify-center transform rotate-6 shadow-2xl animate-bounce">
             <Utensils size={80} className="text-white drop-shadow-lg" />
          </div>
        </div>
        
        <div className="grid grid-cols-2 gap-x-12 gap-y-20">
          {ready.map(o => (
            <div key={o.id} className="text-[10rem] font-mono font-black text-white leading-none tracking-tighter drop-shadow-[0_10px_30px_rgba(255,255,25
