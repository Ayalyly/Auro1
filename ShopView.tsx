
import React, { useState, useRef, useEffect } from 'react';
import { InventoryItem, UserProfile, OrderHistory, ShopNPC, Message, Sender, Character, Transaction } from '../types';
import { GeminiService } from '../services/geminiService';

interface ShopViewProps {
  user: UserProfile;
  character: Character;
  setUser: (user: UserProfile) => void;
  onClose: () => void;
  t: (key: string) => string;
}

const ShopView: React.FC<ShopViewProps> = ({ user, character, setUser, onClose, t }) => {
  const [currentNPC, setCurrentNPC] = useState<ShopNPC | null>(null);
  const [shopTab, setShopTab] = useState<'browse' | 'consult' | 'cart' | 'invoice' | 'history'>('browse');
  const [cart, setCart] = useState<InventoryItem[]>([]);
  const [shopMessages, setShopMessages] = useState<Message[]>([]);
  const [npcProposals, setNpcProposals] = useState<InventoryItem[]>([]);
  const [isThinking, setIsThinking] = useState(false);
  const [inputValue, setInputValue] = useState('');
  const [lastOrder, setLastOrder] = useState<OrderHistory | null>(null);
  
  const geminiRef = useRef(new GeminiService());
  const chatEndRef = useRef<HTMLDivElement>(null);

  // FIX: Safety Checks for World Data
  const shopItems = character.world?.shopItems || [];
  const shopNPCs = character.world?.shopNPCs || [];
  const currency = character.world?.currency || user.currencyName || 'Xu';

  useEffect(() => {
    chatEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [shopMessages, npcProposals]);

  const renderIcon = (iconStr: string, sizeClass = "text-5xl") => {
     if (!iconStr) return <div className={sizeClass}>📦</div>;
     if (iconStr.startsWith('http')) {
        return <img src={iconStr} className={`object-cover rounded-md ${sizeClass.replace('text-', 'w-').replace('xl', '16 h-16')}`} alt="item" />;
     }
     return <div className={sizeClass}>{iconStr}</div>;
  };

  const handleConsultNPC = async () => {
    if (!inputValue.trim() || !currentNPC || isThinking) return;
    
    const userMsg: Message = { id: Date.now().toString(), sender: Sender.USER, text: inputValue, timestamp: Date.now() };
    setShopMessages(prev => [...prev, userMsg]);
    setInputValue('');
    setIsThinking(true);

    try {
      const response = await geminiRef.current.chatWithShopkeeper(currentNPC, shopMessages, inputValue);
      const npcMsg: Message = { id: (Date.now() + 1).toString(), sender: Sender.SHOPKEEPER, text: response.text, timestamp: Date.now() };
      setShopMessages(prev => [...prev, npcMsg]);
      
      if (response.proposals && response.proposals.length > 0) {
        setNpcProposals(response.proposals);
      }
    } catch (e) {
      console.error("Shop Error:", e);
      setShopMessages(prev => [...prev, { id: 'err', sender: Sender.SHOPKEEPER, text: "Tôi hơi bận chút, bạn nói lại món bạn cần nhé?", timestamp: Date.now() }]);
    } finally {
      setIsThinking(false);
    }
  };

  const addToCart = (item: InventoryItem) => {
    const existing = cart.find(i => i.name === item.name);
    if (existing) {
      setCart(cart.map(i => i.name === item.name ? { ...i, quantity: (i.quantity || 1) + 1 } : i));
    } else {
      setCart([...cart, { ...item, quantity: 1, id: 'd-' + Math.random().toString(36).substr(2, 5) }]);
    }
  };

  const handleCheckout = () => {
    const total = cart.reduce((acc, i) => acc + i.value * (i.quantity || 1), 0);
    if (user.money < total) return alert(`Bạn không đủ ${currency} để mua hàng!`);

    const order: OrderHistory = {
      id: "ORD-" + Math.random().toString(36).substr(2, 6).toUpperCase(),
      date: Date.now(),
      items: [...cart],
      total,
      shopkeeper: currentNPC?.name || 'Auro Shop'
    };

    const newInventory = [...user.inventory];
    cart.forEach(cItem => {
      const idx = newInventory.findIndex(i => i.name === cItem.name);
      if (idx > -1) newInventory[idx].quantity = (newInventory[idx].quantity || 0) + (cItem.quantity || 1);
      else newInventory.push({ ...cItem });
    });

    // Create a Transaction record
    const transaction: Transaction = {
        id: 'tx-' + Date.now(),
        type: 'OUT',
        amount: total,
        description: `Mua sắm tại ${currentNPC?.name || 'Shop'}`,
        date: Date.now(),
        relatedItem: cart.length > 1 ? `${cart[0].name} +${cart.length-1}` : cart[0].name
    };

    // Safe spread for existing arrays
    setUser({
      ...user,
      money: user.money - total,
      inventory: newInventory,
      purchaseHistory: [order, ...(user.purchaseHistory || [])],
      transactions: [transaction, ...(user.transactions || [])]
    });

    setLastOrder(order);
    setCart([]);
    setShopTab('invoice');
  };

  return (
    <div className="h-full flex flex-col bg-white">
      {/* HEADER */}
      <div className="p-6 border-b border-slate-100 flex justify-between items-center bg-white shadow-sm z-10">
         <div className="flex items-center gap-3">
             {currentNPC && <button onClick={() => setCurrentNPC(null)} className="w-8 h-8 rounded-full bg-slate-100 flex items-center justify-center hover:bg-slate-200"><i className="fa-solid fa-chevron-left"></i></button>}
             <div>
                <h2 className="text-xl font-black text-slate-800 uppercase tracking-tighter">{t('shop.title')}</h2>
                <p className="text-[10px] font-bold text-slate-400 uppercase tracking-widest">{currentNPC ? currentNPC.name : t('shop.default_npc')}</p>
             </div>
         </div>
         <div className="flex items-center gap-4">
             <div className="bg-amber-50 px-3 py-1 rounded-full border border-amber-100 flex items-center gap-2">
                 <span className="text-amber-500 font-bold text-xs">{user.money.toLocaleString()}</span>
                 <span className="text-[9px] font-black text-amber-400 uppercase">{currency}</span>
             </div>
             <button onClick={onClose} className="w-9 h-9 rounded-full bg-slate-50 text-slate-400 hover:text-slate-600 flex items-center justify-center transition-colors shadow-sm"><i className="fa-solid fa-xmark"></i></button>
         </div>
      </div>

      {/* BODY */}
      <div className="flex-1 overflow-hidden flex flex-col relative">
          {!currentNPC ? (
              // NPC SELECTION LIST
              <div className="flex-1 overflow-y-auto p-6 grid grid-cols-1 gap-4 custom-scrollbar">
                  {shopNPCs.length === 0 && <div className="text-center text-slate-400 py-10">{t('shop.empty_street')}</div>}
                  {shopNPCs.map(npc => (
                      <div key={npc.id} onClick={() => { setCurrentNPC(npc); setShopTab('browse'); }} className="bg-white border border-slate-100 p-4 rounded-3xl shadow-sm hover:shadow-md hover:border-indigo-200 transition-all cursor-pointer flex items-center gap-4 group">
                          <img src={npc.avatar} className="w-20 h-20 rounded-2xl object-cover border-2 border-white shadow-md group-hover:scale-105 transition-transform" />
                          <div className="flex-1">
                              <h3 className="font-black text-slate-800 text-sm uppercase">{npc.name}</h3>
                              <p className="text-[10px] font-bold text-indigo-400 uppercase tracking-wide mb-1">{npc.specialty}</p>
                              <p className="text-[11px] text-slate-500 italic line-clamp-2">"{npc.greeting}"</p>
                          </div>
                          <div className="w-10 h-10 rounded-full bg-slate-50 flex items-center justify-center text-slate-300 group-hover:bg-indigo-500 group-hover:text-white transition-colors">
                              <i className="fa-solid fa-arrow-right"></i>
                          </div>
                      </div>
                  ))}
              </div>
          ) : (
              // SHOP INTERFACE
              <>
                  {/* TABS */}
                  <div className="flex px-6 pt-2 bg-slate-50 border-b border-slate-100 shrink-0">
                      {[
                          {id: 'browse', icon: 'fa-bag-shopping', label: t('shop.tab.browse')},
                          {id: 'consult', icon: 'fa-comments', label: t('shop.tab.consult')},
                          {id: 'cart', icon: 'fa-cart-shopping', label: `${t('shop.tab.cart')} (${cart.reduce((a,b)=>a+(b.quantity||1),0)})`},
                          {id: 'history', icon: 'fa-clock-rotate-left', label: t('shop.tab.history')}
                      ].map(t => (
                          <button 
                            key={t.id} 
                            onClick={() => setShopTab(t.id as any)}
                            className={`flex-1 py-3 text-[10px] font-black uppercase tracking-widest border-b-2 transition-all flex items-center justify-center gap-2 ${shopTab === t.id ? 'border-indigo-500 text-indigo-600 bg-white rounded-t-xl' : 'border-transparent text-slate-400 hover:text-slate-600'}`}
                          >
                              <i className={`fa-solid ${t.icon}`}></i> <span className="hidden sm:inline">{t.label}</span>
                          </button>
                      ))}
                  </div>

                  {/* CONTENT */}
                  <div className="flex-1 overflow-y-auto p-6 bg-slate-50/50 custom-scrollbar">
                      {shopTab === 'browse' && (
                          <div className="grid grid-cols-2 gap-4">
                              {shopItems.map(item => (
                                  <div key={item.id} className="bg-white p-4 rounded-3xl border border-slate-100 hover:border-indigo-300 hover:shadow-lg transition-all group flex flex-col">
                                      <div className="h-24 flex items-center justify-center mb-2 bg-slate-50 rounded-2xl group-hover:scale-105 transition-transform">{renderIcon(item.icon)}</div>
                                      <h4 className="font-black text-slate-700 text-xs uppercase line-clamp-1">{item.name}</h4>
                                      <p className="text-[9px] text-slate-400 italic line-clamp-2 min-h-[2.5em] mb-2">{item.description}</p>
                                      <div className="mt-auto flex justify-between items-center pt-3 border-t border-slate-50">
                                          <span className="font-black text-amber-500 text-xs">{item.value.toLocaleString()}</span>
                                          <button onClick={() => addToCart(item)} className="w-8 h-8 rounded-full bg-slate-100 text-slate-500 hover:bg-indigo-500 hover:text-white transition-colors flex items-center justify-center shadow-sm active:scale-90">
                                              <i className="fa-solid fa-plus"></i>
                                          </button>
                                      </div>
                                  </div>
                              ))}
                          </div>
                      )}

                      {shopTab === 'consult' && (
                          <div className="flex flex-col h-full">
                              <div className="flex-1 space-y-4 mb-4">
                                  {shopMessages.length === 0 && (
                                      <div className="text-center py-10 opacity-50">
                                          <img src={currentNPC.avatar} className="w-16 h-16 rounded-full mx-auto mb-3 opacity-80 grayscale" />
                                          <p className="text-[10px] font-bold uppercase text-slate-400">{t('shop.empty_chat')}</p>
                                      </div>
                                  )}
                                  {shopMessages.map(msg => (
                                      <div key={msg.id} className={`flex ${msg.sender === Sender.USER ? 'justify-end' : 'justify-start'}`}>
                                          <div className={`max-w-[85%] p-3 rounded-2xl text-[11px] ${msg.sender === Sender.USER ? 'bg-indigo-500 text-white rounded-br-none' : 'bg-white border border-slate-100 text-slate-700 rounded-bl-none shadow-sm'}`}>
                                              {msg.text}
                                          </div>
                                      </div>
                                  ))}
                                  {isThinking && <div className="flex justify-start"><div className="bg-white border border-slate-100 p-3 rounded-2xl rounded-bl-none shadow-sm"><i className="fa-solid fa-ellipsis fa-bounce text-slate-400"></i></div></div>}
                                  
                                  {/* Proposals */}
                                  {npcProposals.length > 0 && (
                                      <div className="my-4 bg-indigo-50 p-4 rounded-2xl border border-indigo-100">
                                          <p className="text-[9px] font-bold text-indigo-400 uppercase tracking-widest mb-3">{t('shop.proposal')}</p>
                                          <div className="space-y-2">
                                              {npcProposals.map((prop, idx) => (
                                                  <div key={idx} className="flex items-center gap-3 bg-white p-2 rounded-xl border border-indigo-50">
                                                      <div className="text-2xl">{prop.icon}</div>
                                                      <div className="flex-1">
                                                          <p className="text-[10px] font-bold text-slate-700">{prop.name}</p>
                                                          <p className="text-[9px] text-amber-500 font-bold">{prop.value.toLocaleString()} {currency}</p>
                                                      </div>
                                                      <button onClick={() => addToCart(prop)} className="px-3 py-1 bg-indigo-500 text-white text-[9px] font-bold rounded-lg hover:bg-indigo-600">{t('shop.btn.add')}</button>
                                                  </div>
                                              ))}
                                          </div>
                                      </div>
                                  )}
                                  <div ref={chatEndRef} />
                              </div>
                              <div className="relative">
                                  <input 
                                    className="w-full bg-white border border-slate-200 rounded-full pl-4 pr-12 py-3 text-xs outline-none focus:border-indigo-300 focus:ring-2 focus:ring-indigo-100 transition-all shadow-sm"
                                    placeholder={t('shop.consult_placeholder')}
                                    value={inputValue}
                                    onChange={e => setInputValue(e.target.value)}
                                    onKeyDown={e => e.key === 'Enter' && handleConsultNPC()}
                                    disabled={isThinking}
                                  />
                                  <button onClick={handleConsultNPC} disabled={isThinking || !inputValue.trim()} className="absolute right-1 top-1 w-10 h-10 bg-indigo-500 text-white rounded-full flex items-center justify-center hover:bg-indigo-600 disabled:opacity-50 transition-colors">
                                      <i className="fa-solid fa-paper-plane text-xs"></i>
                                  </button>
                              </div>
                          </div>
                      )}

                      {shopTab === 'cart' && (
                          <div className="h-full flex flex-col">
                              {cart.length === 0 ? (
                                  <div className="flex-1 flex flex-col items-center justify-center text-slate-300">
                                      <i className="fa-solid fa-cart-shopping text-4xl mb-3"></i>
                                      <p className="text-[10px] font-bold uppercase">{t('shop.cart_empty')}</p>
                                  </div>
                              ) : (
                                  <div className="flex-1 space-y-3">
                                      {cart.map((item, idx) => (
                                          <div key={idx} className="flex items-center gap-4 bg-white p-3 rounded-2xl border border-slate-100 shadow-sm">
                                              <div className="w-12 h-12 bg-slate-50 rounded-xl flex items-center justify-center text-2xl">{item.icon}</div>
                                              <div className="flex-1">
                                                  <h4 className="text-[11px] font-bold text-slate-700 uppercase">{item.name}</h4>
                                                  <p className="text-[10px] text-amber-500 font-bold">{item.value.toLocaleString()} {currency} x{item.quantity || 1}</p>
                                              </div>
                                              <button onClick={() => setCart(cart.filter((_, i) => i !== idx))} className="text-slate-300 hover:text-rose-500"><i className="fa-solid fa-trash"></i></button>
                                          </div>
                                      ))}
                                  </div>
                              )}
                              
                              {cart.length > 0 && (
                                  <div className="mt-4 bg-white p-5 rounded-3xl border border-slate-100 shadow-lg">
                                      <div className="flex justify-between items-center mb-4">
                                          <span className="text-[10px] font-bold text-slate-400 uppercase tracking-widest">{t('shop.total')}</span>
                                          <span className="text-xl font-black text-slate-800">{cart.reduce((a,b)=>a+b.value*(b.quantity||1),0).toLocaleString()} <span className="text-xs text-amber-500">{currency}</span></span>
                                      </div>
                                      <button onClick={handleCheckout} className="w-full py-4 bg-slate-900 text-white rounded-2xl font-black uppercase text-[10px] tracking-widest hover:bg-slate-800 active:scale-95 transition-all shadow-md">
                                          {t('shop.checkout')} <i className="fa-solid fa-check ml-1"></i>
                                      </button>
                                  </div>
                              )}
                          </div>
                      )}

                      {shopTab === 'invoice' && lastOrder && (
                          <div className="flex flex-col items-center justify-center h-full animate-in zoom-in-95">
                              <div className="w-16 h-16 bg-emerald-500 text-white rounded-full flex items-center justify-center text-3xl shadow-lg mb-6 animate-pop">
                                  <i className="fa-solid fa-check"></i>
                              </div>
                              <h3 className="text-xl font-black text-slate-800 uppercase mb-1">{t('shop.success')}</h3>
                              <p className="text-[10px] text-slate-500 font-bold uppercase tracking-widest mb-8">{t('shop.order_id')}: {lastOrder.id}</p>
                              
                              <div className="w-full bg-white p-6 rounded-3xl border border-dashed border-slate-300 relative">
                                  <div className="absolute -left-3 top-1/2 w-6 h-6 bg-slate-50 rounded-full"></div>
                                  <div className="absolute -right-3 top-1/2 w-6 h-6 bg-slate-50 rounded-full"></div>
                                  
                                  <div className="space-y-2 mb-4 border-b border-slate-100 pb-4">
                                      {lastOrder.items.map((i, idx) => (
                                          <div key={idx} className="flex justify-between text-[11px]">
                                              <span className="text-slate-600">{i.name} x{i.quantity||1}</span>
                                              <span className="font-bold text-slate-800">{(i.value * (i.quantity||1)).toLocaleString()}</span>
                                          </div>
                                      ))}
                                  </div>
                                  <div className="flex justify-between items-center">
                                      <span className="font-black text-slate-400 text-[10px] uppercase">{t('shop.total')}</span>
                                      <span className="font-black text-emerald-500 text-lg">{lastOrder.total.toLocaleString()}</span>
                                  </div>
                              </div>
                              
                              <button onClick={() => setShopTab('browse')} className="mt-8 px-8 py-3 bg-slate-100 text-slate-600 rounded-xl text-[10px] font-bold uppercase hover:bg-slate-200 transition-colors">{t('shop.continue')}</button>
                          </div>
                      )}

                      {shopTab === 'history' && (
                          <div className="space-y-4">
                              {(user.purchaseHistory || []).length === 0 && <div className="text-center py-10 text-slate-400 italic text-xs">{t('shop.history_empty')}</div>}
                              {(user.purchaseHistory || []).map(order => (
                                  <div key={order.id} className="bg-white p-4 rounded-2xl border border-slate-100 shadow-sm">
                                      <div className="flex justify-between items-center mb-2">
                                          <span className="text-[9px] font-black text-slate-400 bg-slate-50 px-2 py-1 rounded uppercase tracking-wider">{order.id}</span>
                                          <span className="text-[9px] text-slate-400">{new Date(order.date).toLocaleDateString()}</span>
                                      </div>
                                      <div className="flex gap-2 overflow-x-auto pb-2 mb-2 custom-scrollbar">
                                          {order.items.map((i, idx) => (
                                              <div key={idx} className="w-10 h-10 bg-slate-50 rounded-lg flex-shrink-0 flex items-center justify-center text-lg border border-slate-100" title={i.name}>
                                                  {i.icon}
                                              </div>
                                          ))}
                                      </div>
                                      <div className="flex justify-between items-center border-t border-slate-50 pt-2">
                                          <span className="text-[10px] font-bold text-slate-500 uppercase">{order.shopkeeper}</span>
                                          <span className="text-[11px] font-black text-slate-800">{order.total.toLocaleString()} {currency}</span>
                                      </div>
                                  </div>
                              ))}
                          </div>
                      )}
                  </div>
              </>
          )}
      </div>
    </div>
  );
};

export default ShopView;
