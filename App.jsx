import React, { useState, useEffect, useMemo } from 'react';
import { 
  Utensils, ClipboardList, Megaphone, 
  CheckCircle2, Clock, User, ShoppingCart, X
} from 'lucide-react';

// --- 配置資訊 ---
// 請在此填入您的 Supabase 資訊
const SUPABASE_URL = "https://loekumnpivivqcoykppz.supabase.co"; 
const SUPABASE_ANON_KEY = "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImxvZWt1bW5waXZpdnFjb3lrcHB6Iiwicm9sZSI6ImFub24iLCJpYXQiOjE3NzYzMjk3ODgsImV4cCI6MjA5MTkwNTc4OH0.-k9GRofvdNxYFgRmfCSVkwtSUshcpt73DZ85C4Sv_qk"; 

export default function App() {
  const [view, setView] = useState('order'); 
  const [orders, setOrders] = useState([]);
  const [loading, setLoading] = useState(true);
  const [supabaseClient, setSupabaseClient] = useState(null);

  // (1) 動態載入 Supabase SDK 並初始化
  useEffect(() => {
    if (!SUPABASE_URL || !SUPABASE_ANON_KEY) {
      setLoading(false);
      return;
    }

    const loadSupabase = () => {
      if (window.supabase) {
        const client = window.supabase.createClient(SUPABASE_URL, SUPABASE_ANON_KEY);
        setSupabaseClient(client);
        return;
      }

      const script = document.createElement('script');
      script.src = 'https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2';
      script.async = true;
      script.onload = () => {
        const client = window.supabase.createClient(SUPABASE_URL, SUPABASE_ANON_KEY);
        setSupabaseClient(client);
      };
      document.head.appendChild(script);
    };

    loadSupabase();
  }, []);

  // (2) 獲取初始數據與設定 Real-time 監聽
  useEffect(() => {
    if (!supabaseClient) return;

    const fetchOrders = async () => {
      const { data, error } = await supabaseClient
        .from('orders')
        .select('*')
        .order('created_at', { ascending: true });
      
      if (!error) {
        setOrders(data || []);
        setLoading(false);
      } else {
        console.error("Fetch error:", error);
        setLoading(false);
      }
    };

    fetchOrders();

    // 訂閱即時變動
    const channel = supabaseClient
      .channel('orders_realtime')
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
      supabaseClient.removeChannel(channel);
    };
  }, [supabaseClient]);

  const renderView = () => {
    if (!SUPABASE_URL || !SUPABASE_ANON_KEY) {
      return (
        <div className="flex flex-col items-center justify-center h-[60vh] text-slate-500">
          <div className="bg-red-50 border border-red-200 p-6 rounded-2xl text-center shadow-sm">
            <h3 className="text-red-600 font-bold text-lg mb-2">未設定 Supabase 連線資訊</h3>
            <p>請在程式碼頂部的 `SUPABASE_URL` 與 `SUPABASE_ANON_KEY` 填入您的資訊。</p>
          </div>
        </div>
      );
    }

    if (loading || !supabaseClient) return (
      <div className="flex flex-col items-center justify-center h-[60vh]">
        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-orange-500 mb-4"></div>
        <p className="text-slate-400">正在建立加密連線...</p>
      </div>
    );

    switch (view) {
      case 'order': return <OrderTerminal orders={orders} supabase={supabaseClient} />;
      case 'kitchen': return <KitchenTerminal orders={orders} supabase={supabaseClient} />;
      case 'announcement': return <AnnouncementTerminal orders={orders} />;
      default: return <OrderTerminal orders={orders} supabase={supabaseClient} />;
    }
  };

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 font-sans">
      <nav className="bg-white border-b border-slate-200 px-4 py-2 flex justify-between items-center sticky top-0 z-50">
        <div className="flex items-center gap-2">
          <div className="bg-orange-500 p-2 rounded-lg text-white">
            <Utensils size={24} />
          </div>
          <h1 className="font-bold text-xl tracking-tight">緯量餐飲系統</h1>
        </div>
        <div className="flex gap-2">
          <button onClick={() => setView('order')} className={`px-4 py-2 rounded-md transition-all flex items-center gap-2 ${view === 'order' ? 'bg-orange-500 text-white shadow-md' : 'hover:bg-slate-100'}`}><ShoppingCart size={18} /> 點餐端</button>
          <button onClick={() => setView('kitchen')} className={`px-4 py-2 rounded-md transition-all flex items-center gap-2 ${view === 'kitchen' ? 'bg-orange-500 text-white shadow-md' : 'hover:bg-slate-100'}`}><ClipboardList size={18} /> 廚房端</button>
          <button onClick={() => setView('announcement')} className={`px-4 py-2 rounded-md transition-all flex items-center gap-2 ${view === 'announcement' ? 'bg-orange-500 text-white shadow-md' : 'hover:bg-slate-100'}`}><Megaphone size={18} /> 公告端</button>
        </div>
      </nav>
      <main className="p-4">{renderView()}</main>
    </div>
  );
}

// --- 點餐端 ---
function OrderTerminal({ orders, supabase }) {
  const [orderType, setOrderType] = useState('onsite');
  const [orderNum, setOrderNum] = useState('');
  const [pickupTime, setPickupTime] = useState('12:00');
  const [cart, setCart] = useState([]);
  const [note, setNote] = useState('');

  const total = cart.reduce((sum, item) => sum + (item.price * item.quantity), 0);

  const addToCart = (item) => {
    setCart(prev => {
      const existing = prev.find(i => i.id === item.id);
      if (existing) return prev.map(i => i.id === item.id ? { ...i, quantity: i.quantity + 1 } : i);
      return [...prev, { ...item, quantity: 1 }];
    });
  };

  const submitOrder = async () => {
    if (cart.length === 0) return;
    if (orderType === 'preorder' && !orderNum) {
      alert("預訂單請輸入末三碼");
      return;
    }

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
  };

  const updateStatus = async (id, status) => {
    if (status === 'deleted') {
      await supabase.from('orders').delete().eq('id', id);
    } else {
      await supabase.from('orders').update({ status }).eq('id', id);
    }
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
      <div className="lg:col-span-8 bg-white p-6 rounded-2xl shadow-sm border border-slate-200">
        <div className="flex gap-4 mb-6">
          <button onClick={() => setOrderType('onsite')} className={`flex-1 py-3 rounded-xl font-bold border-2 ${orderType === 'onsite' ? 'bg-orange-50 border-orange-500 text-orange-600' : 'border-slate-100 text-slate-400'}`}>現場點餐</button>
          <button onClick={() => setOrderType('preorder')} className={`flex-1 py-3 rounded-xl font-bold border-2 ${orderType === 'preorder' ? 'bg-blue-50 border-blue-500 text-blue-600' : 'border-slate-100 text-slate-400'}`}>預訂取餐</button>
        </div>
        {orderType === 'preorder' && (
          <div className="grid grid-cols-2 gap-4 mb-6">
            <input type="text" value={orderNum} onChange={e => setOrderNum(e.target.value)} placeholder="末三碼" className="p-3 bg-slate-50 border rounded-xl" />
            <select value={pickupTime} onChange={e => setPickupTime(e.target.value)} className="p-3 bg-slate-50 border rounded-xl">
              <option>11:30</option><option>12:00</option><option>12:30</option><option>13:00</option>
            </select>
          </div>
        )}
        <div className="grid grid-cols-2 md:grid-cols-3 gap-3 mb-6">
          {MENU_ITEMS.map(item => (
            <button key={item.id} onClick={() => addToCart(item)} className="p-4 bg-slate-50 rounded-xl hover:bg-orange-50 text-left border border-transparent hover:border-orange-200">
              <div className="font-bold text-lg">{item.name}</div>
              <div className="text-slate-500 text-sm">${item.price}</div>
            </button>
          ))}
        </div>
        <textarea placeholder="備註需求..." value={note} onChange={e => setNote(e.target.value)} className="w-full p-3 bg-slate-50 border rounded-xl h-24 mb-6 outline-none focus:ring-2 focus:ring-orange-500" />
        <button onClick={submitOrder} className="w-full py-4 bg-orange-500 text-white rounded-2xl font-bold text-xl shadow-lg hover:bg-orange-600">送出訂單 (${total})</button>
      </div>
      <div className="lg:col-span-4 bg-slate-900 text-white p-6 rounded-2xl shadow-xl">
        <h3 className="text-orange-400 font-bold mb-6">當前進度</h3>
        <div className="mb-6">
          <p className="text-xs text-slate-500 uppercase mb-3">準備中 PREPARING</p>
          <div className="grid grid-cols-4 gap-2">
            {orders.filter(o => o.status === 'preparing').map(o => <div key={o.id} className="bg-slate-800 text-center py-2 rounded font-mono text-sm">{o.orderNum}</div>)}
          </div>
        </div>
        <div>
          <p className="text-xs text-green-500 uppercase mb-3 font-bold">待取餐 READY</p>
          <div className="grid grid-cols-4 gap-2">
            {orders.filter(o => o.status === 'ready').map(o => (
              <div key={o.id} className="relative group">
                <div className="bg-green-600 text-center py-2 rounded font-mono text-sm font-bold">{o.orderNum}</div>
                <button onClick={() => updateStatus(o.id, 'deleted')} className="absolute -top-1 -right-1 bg-red-500 rounded-full p-0.5 opacity-0 group-hover:opacity-100"><X size={12} /></button>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}

// --- 廚房端 ---
function KitchenTerminal({ orders, supabase }) {
  const nextSevenStats = useMemo(() => {
    const nextSeven = orders.filter(o => o.status === 'preparing').slice(0, 7);
    const stats = {};
    nextSeven.forEach(order => {
      order.items.forEach(item => stats[item.name] = (stats[item.name] || 0) + item.quantity);
    });
    return stats;
  }, [orders]);

  const finishOrder = async (id) => {
    await supabase.from('orders').update({ status: 'ready' }).eq('id', id);
  };

  return (
    <div className="flex h-[calc(100vh-100px)] gap-4">
      <div className="flex-1 flex flex-col gap-4 overflow-hidden">
        <div className="flex-1 bg-white rounded-2xl border overflow-hidden flex flex-col shadow-sm">
          <div className="bg-orange-50 px-4 py-2 border-b border-orange-100 font-bold text-orange-700">現場訂單</div>
          <div className="flex-1 p-4 flex gap-4 overflow-x-auto">
            {orders.filter(o => o.type === 'onsite' && o.status === 'preparing').map(o => <KitchenCard key={o.id} order={o} onFinish={finishOrder} />)}
          </div>
        </div>
        <div className="flex-1 bg-white rounded-2xl border overflow-hidden flex flex-col shadow-sm">
          <div className="bg-blue-50 px-4 py-2 border-b border-blue-100 font-bold text-blue-700">預訂訂單</div>
          <div className="flex-1 p-4 flex gap-4 overflow-x-auto">
            {orders.filter(o => o.type === 'preorder' && o.status === 'preparing').sort((a, b) => (a.pickupTime || "").localeCompare(b.pickupTime || "")).map(o => <KitchenCard key={o.id} order={o} onFinish={finishOrder} />)}
          </div>
        </div>
      </div>
      <div className="w-64 bg-slate-900 text-white p-6 rounded-2xl shadow-xl shrink-0">
        <h3 className="font-bold text-orange-400 mb-6 border-b border-slate-700 pb-3">後續七單統計</h3>
        {Object.entries(nextSevenStats).map(([name, count]) => (
          <div key={name} className="flex justify-between items-center text-xl font-medium mb-3">
            <span className="text-slate-300">{name}</span><span className="bg-slate-800 px-3 py-1 rounded-lg">x {count}</span>
          </div>
        ))}
      </div>
    </div>
  );
}

function KitchenCard({ order, onFinish }) {
  return (
    <div className="w-52 bg-slate-50 border rounded-xl flex flex-col shrink-0 shadow-sm">
      <div className="p-3 border-b flex justify-between items-center bg-white rounded-t-xl">
        <span className="text-2xl font-black">{order.orderNum}</span>
        {order.pickupTime && <span className="text-xs bg-blue-100 text-blue-700 px-1.5 py-0.5 rounded font-bold">{order.pickupTime}</span>}
      </div>
      <div className="flex-1 p-3 space-y-2 overflow-y-auto">
        {order.items.map((it, i) => <div key={i} className="text-lg font-bold text-slate-700">{it.name} <span className="text-orange-500">x {it.quantity}</span></div>)}
        {order.note && <div className="text-xs text-red-500 font-bold italic mt-2 border-t pt-2">*{order.note}</div>}
      </div>
      <button onClick={() => onFinish(order.id)} className="m-3 bg-green-600 text-white py-2 rounded-lg font-bold">出餐</button>
    </div>
  );
}

// --- 公告端 ---
function AnnouncementTerminal({ orders }) {
  const preparing = orders.filter(o => o.status === 'preparing');
  const ready = orders.filter(o => o.status === 'ready');
  return (
    <div className="bg-slate-900 text-white min-h-[85vh] rounded-3xl flex overflow-hidden shadow-2xl">
      <div className="flex-1 p-12 border-r border-slate-800">
        <h2 className="text-5xl font-black text-slate-500 mb-12">準備中</h2>
        <div className="grid grid-cols-2 gap-12">
          {preparing.map(o => <div key={o.id} className="text-7xl font-mono text-slate-600 animate-pulse">{o.orderNum}</div>)}
        </div>
      </div>
      <div className="flex-1 p-12 bg-orange-500/5 relative">
        <h2 className="text-5xl font-black text-orange-500 mb-12">請取餐</h2>
        <div className="grid grid-cols-2 gap-x-12 gap-y-16">
          {ready.map(o => <div key={o.id} className="text-9xl font-mono font-black text-white drop-shadow-2xl">{o.orderNum}</div>)}
        </div>
      </div>
    </div>
  );
}

const MENU_ITEMS = [
  { id: '1', name: '雞蛋', price: 15 },
  { id: '2', name: '豬蛋', price: 20 },
  { id: '3', name: '牛蛋', price: 25 },
  { id: '4', name: '雞不蛋', price: 12 },
  { id: '5', name: '豬不蛋', price: 18 },
  { id: '6', name: '牛不蛋', price: 22 },
  { id: '7', name: '純的', price: 10 },
];
