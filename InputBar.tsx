import React, { useState, useRef, useEffect } from 'react';
import { InventoryItem, UserProfile, AppView } from '../types';

interface InputBarProps {
  onSend: (text: string, image?: string) => void;
  disabled?: boolean;
  user?: UserProfile;
  onNavigate: (view: AppView) => void; // New prop for navigation
}

const InputBar: React.FC<InputBarProps> = ({ onSend, disabled, user, onNavigate }) => {
  const [inputValue, setInputValue] = useState('');
  const [imagePreview, setImagePreview] = useState<string | null>(null);
  const [showMenu, setShowMenu] = useState(false); // Controls the main navigation menu
  const [showItemPicker, setShowItemPicker] = useState(false);
  const [selectedItemForAction, setSelectedItemForAction] = useState<InventoryItem | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const menuRef = useRef<HTMLDivElement>(null);

  const handleSend = () => {
    if ((inputValue.trim() || imagePreview) && !disabled) {
      onSend(inputValue, imagePreview || undefined);
      setInputValue('');
      setImagePreview(null);
      setShowItemPicker(false);
    }
  };

  // Close menu when clicking outside
  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(event.target as Node)) {
        setShowMenu(false);
      }
    };
    if (showMenu) document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, [showMenu]);

  useEffect(() => {
    if (inputValue.endsWith('#')) {
      setShowItemPicker(true);
    } else if (!inputValue.includes('#')) {
      setShowItemPicker(false);
    }
  }, [inputValue]);

  const insertActionTag = (action: 'GIFT' | 'USE') => {
    if (!selectedItemForAction) return;
    const tag = action === 'GIFT' 
      ? `[TẶNG: ${selectedItemForAction.icon} ${selectedItemForAction.name.toUpperCase()}] `
      : `[SỬ_DỤNG: ${selectedItemForAction.icon} ${selectedItemForAction.name.toUpperCase()}] `;
    
    const newVal = inputValue.slice(0, -1) + tag;
    setInputValue(newVal);
    setSelectedItemForAction(null);
    setShowItemPicker(false);
  };

  const handleImageUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      const reader = new FileReader();
      reader.onloadend = () => {
         setImagePreview(reader.result as string);
         if (fileInputRef.current) fileInputRef.current.value = '';
      };
      reader.readAsDataURL(file);
    }
  };

  const triggerTransfer = () => {
      const amountStr = window.prompt("Nhập số tiền bạn muốn chuyển (VD: 50000):");
      if (amountStr) {
          const cleanStr = amountStr.replace(/[^0-9]/g, '');
          const amount = parseInt(cleanStr, 10);
          if (!isNaN(amount) && amount > 0) {
              const baseValue = inputValue.endsWith('#') ? inputValue.slice(0, -1) : inputValue;
              const prefix = baseValue.trim() ? baseValue.trim() + ' ' : '';
              setInputValue(prefix + `[CHUYỂN_KHOẢN: ${amount}]`);
              setShowItemPicker(false);
          } else { alert("Số tiền không hợp lệ!"); }
      }
  };

  const handleMenuClick = (view: AppView) => {
      onNavigate(view);
      setShowMenu(false);
  };

  return (
    // GLASS INPUT CONTAINER
    <div className="px-2 py-3 bg-white border-t border-slate-100 relative z-50 shadow-[0_-5px_20px_rgba(0,0,0,0.05)]">
      
      {/* MAIN NAVIGATION MENU OVERLAY */}
      {showMenu && (
        <div className="absolute bottom-full left-0 right-0 p-4 animate-in slide-in-from-bottom-5 fade-in duration-200 z-50">
            {/* SOLID WHITE BACKGROUND - NO TRANSPARENCY */}
            <div ref={menuRef} className="bg-white rounded-[2.5rem] shadow-2xl border border-slate-200 p-6">
                <div className="flex justify-between items-center mb-5">
                    <h3 className="text-sm font-black text-slate-800 uppercase tracking-widest ml-1">Menu Tính Năng</h3>
                    <button onClick={() => setShowMenu(false)} className="w-8 h-8 rounded-full bg-slate-50 text-slate-400 hover:bg-rose-50 hover:text-rose-500 transition-colors flex items-center justify-center"><i className="fa-solid fa-xmark"></i></button>
                </div>
                
                <div className="grid grid-cols-3 gap-4">
                    {/* SOCIAL */}
                    <button onClick={() => handleMenuClick('social')} className="flex flex-col items-center gap-2 group p-3 rounded-3xl hover:bg-blue-50 transition-colors active:scale-95 border border-transparent hover:border-blue-100">
                        <div className="w-14 h-14 bg-gradient-to-br from-blue-50 to-white text-blue-500 rounded-2xl flex items-center justify-center text-2xl shadow-sm border border-blue-100 group-hover:scale-110 transition-transform"><i className="fa-solid fa-globe"></i></div>
                        <span className="text-[10px] font-black uppercase text-slate-500 group-hover:text-blue-500">Mạng XH</span>
                    </button>

                    {/* PHONE */}
                    <button onClick={() => handleMenuClick('phone')} className="flex flex-col items-center gap-2 group p-3 rounded-3xl hover:bg-pink-50 transition-colors active:scale-95 border border-transparent hover:border-pink-100">
                        <div className="w-14 h-14 bg-gradient-to-br from-pink-50 to-white text-pink-500 rounded-2xl flex items-center justify-center text-2xl shadow-sm border border-pink-100 group-hover:scale-110 transition-transform"><i className="fa-solid fa-mobile-screen-button"></i></div>
                        <span className="text-[10px] font-black uppercase text-slate-500 group-hover:text-pink-500">Điện thoại</span>
                    </button>

                    {/* SHOP */}
                    <button onClick={() => handleMenuClick('shop')} className="flex flex-col items-center gap-2 group p-3 rounded-3xl hover:bg-purple-50 transition-colors active:scale-95 border border-transparent hover:border-purple-100">
                        <div className="w-14 h-14 bg-gradient-to-br from-purple-50 to-white text-purple-500 rounded-2xl flex items-center justify-center text-2xl shadow-sm border border-purple-100 group-hover:scale-110 transition-transform"><i className="fa-solid fa-store"></i></div>
                        <span className="text-[10px] font-black uppercase text-slate-500 group-hover:text-purple-500">Cửa hàng</span>
                    </button>

                    {/* PROFILE */}
                    <button onClick={() => handleMenuClick('profile')} className="flex flex-col items-center gap-2 group p-3 rounded-3xl hover:bg-amber-50 transition-colors active:scale-95 border border-transparent hover:border-amber-100">
                        <div className="w-14 h-14 bg-gradient-to-br from-amber-50 to-white text-amber-500 rounded-2xl flex items-center justify-center text-2xl shadow-sm border border-amber-100 group-hover:scale-110 transition-transform"><i className="fa-solid fa-circle-user"></i></div>
                        <span className="text-[10px] font-black uppercase text-slate-500 group-hover:text-amber-500">Hồ sơ</span>
                    </button>

                    {/* TIMELINE (REPLACES MEMORIES) */}
                    <button onClick={() => handleMenuClick('timeline')} className="flex flex-col items-center gap-2 group p-3 rounded-3xl hover:bg-indigo-50 transition-colors active:scale-95 border border-transparent hover:border-indigo-100">
                        <div className="w-14 h-14 bg-gradient-to-br from-indigo-50 to-white text-indigo-500 rounded-2xl flex items-center justify-center text-2xl shadow-sm border border-indigo-100 group-hover:scale-110 transition-transform"><i className="fa-solid fa-code-branch"></i></div>
                        <span className="text-[10px] font-black uppercase text-slate-500 group-hover:text-indigo-500">Timeline</span>
                    </button>

                    {/* INVENTORY */}
                    <button onClick={() => handleMenuClick('inventory')} className="flex flex-col items-center gap-2 group p-3 rounded-3xl hover:bg-emerald-50 transition-colors active:scale-95 border border-transparent hover:border-emerald-100">
                        <div className="w-14 h-14 bg-gradient-to-br from-emerald-50 to-white text-emerald-500 rounded-2xl flex items-center justify-center text-2xl shadow-sm border border-emerald-100 group-hover:scale-110 transition-transform"><i className="fa-solid fa-box-open"></i></div>
                        <span className="text-[10px] font-black uppercase text-slate-500 group-hover:text-emerald-500">Túi đồ</span>
                    </button>
                </div>
            </div>
        </div>
      )}

      {/* Action Popup for Item (# Menu) - SOLID BG FIX */}
      {selectedItemForAction && (
        <div className="absolute bottom-full left-4 right-4 mb-3 bg-white border border-slate-100 rounded-2xl p-4 animate-in zoom-in duration-200 shadow-2xl z-50 flex flex-col items-center text-center">
           <div className="text-4xl mb-2">{selectedItemForAction.icon}</div>
           <h3 className="font-black text-slate-800 uppercase tracking-tight mb-4 text-sm">{selectedItemForAction.name}</h3>
           <div className="flex gap-3 w-full">
              <button onClick={() => insertActionTag('USE')} className="flex-1 py-3 bg-slate-100 text-slate-600 rounded-xl font-black text-[10px] uppercase tracking-widest hover:bg-slate-200 transition-colors">Sử dụng</button>
              <button onClick={() => insertActionTag('GIFT')} className="flex-1 py-3 bg-gradient-to-r from-pink-500 to-rose-500 text-white rounded-xl font-black text-[10px] uppercase tracking-widest hover:shadow-lg transition-all">Tặng quà</button>
           </div>
           <button onClick={() => setSelectedItemForAction(null)} className="mt-3 text-[10px] text-slate-400 font-bold uppercase hover:text-slate-600">Huỷ bỏ</button>
        </div>
      )}

      {/* Item Picker (Triggered by #) - SOLID BG FIX */}
      {showItemPicker && !selectedItemForAction && user && (
        <div className="absolute bottom-full left-4 right-4 mb-3 bg-white border border-slate-100 rounded-2xl p-4 animate-in slide-in-from-bottom-2 duration-200 shadow-2xl max-h-64 overflow-y-auto custom-scrollbar">
           <div className="flex justify-between items-center mb-3">
             <p className="text-[10px] font-black text-indigo-500 uppercase tracking-widest"><i className="fa-solid fa-bolt mr-1"></i> Quick Action</p>
             <button onClick={() => setShowItemPicker(false)} className="text-slate-400 hover:text-slate-600"><i className="fa-solid fa-xmark"></i></button>
           </div>
           <button onClick={triggerTransfer} className="w-full flex items-center gap-3 p-3 bg-emerald-50 rounded-xl border border-emerald-100 hover:border-emerald-300 hover:shadow-md transition-all group mb-4 text-left active:scale-95">
                <div className="w-8 h-8 rounded-full bg-emerald-500 text-white flex items-center justify-center group-hover:scale-110 transition-transform"><i className="fa-solid fa-money-bill-transfer"></i></div>
                <div><p className="text-[10px] font-black text-slate-700 uppercase">Chuyển tiền</p></div>
           </button>
           <p className="text-[9px] font-bold text-slate-400 uppercase tracking-widest mb-2 ml-1">Vật phẩm</p>
           {user.inventory.length > 0 ? (
                <div className="grid grid-cols-2 gap-2">
                    {user.inventory.map((item, idx) => (
                        <button key={idx} onClick={() => setSelectedItemForAction(item)} className="flex flex-col items-center p-3 bg-white rounded-xl border border-slate-100 hover:border-indigo-400 hover:shadow-md transition-all group">
                        <span className="text-2xl mb-1 group-hover:scale-110 transition-transform">{item.icon}</span>
                        <p className="text-[9px] font-bold text-slate-700 text-center line-clamp-1">{item.name}</p>
                        </button>
                    ))}
                </div>
           ) : <div className="text-center py-4 opacity-50 text-[10px] italic text-slate-400">Túi đồ trống.</div>}
        </div>
      )}

      {/* Image Preview */}
      {imagePreview && (
        <div className="absolute -top-24 left-4 bg-white p-2 rounded-2xl shadow-lg border border-slate-100 animate-in zoom-in duration-200 z-50">
          <img src={imagePreview} className="w-20 h-20 object-cover rounded-xl" />
          <button onClick={() => setImagePreview(null)} className="absolute -top-2 -right-2 bg-rose-500 text-white rounded-full w-6 h-6 flex items-center justify-center text-[10px] shadow-md hover:bg-rose-600"><i className="fa-solid fa-xmark"></i></button>
        </div>
      )}

      <div className="flex items-end gap-2">
        <input type="file" accept="image/*" className="hidden" ref={fileInputRef} onChange={handleImageUpload} />
        
        {/* NEW MENU BUTTON - SOLID WHITE */}
        <button 
           onClick={() => setShowMenu(!showMenu)} 
           className={`w-10 h-10 mb-0.5 rounded-2xl flex items-center justify-center transition-all shadow-sm active:scale-95 shrink-0 ${showMenu ? 'bg-[var(--primary)] text-white rotate-45' : 'bg-slate-100 text-[var(--text-soft)] hover:text-[var(--primary)] border border-slate-200'}`}
        >
          <i className="fa-solid fa-plus text-sm"></i>
        </button>
        
        {/* Image Upload Button */}
        <button 
           type="button"
           onClick={() => fileInputRef.current?.click()} 
           className="w-8 h-10 mb-0.5 rounded-2xl text-[var(--text-soft)] hover:text-[var(--primary)] transition-colors flex items-center justify-center active:scale-95 shrink-0"
        >
          <i className="fa-regular fa-image text-lg"></i>
        </button>
        
        {/* Input Text Area - INCREASED WIDTH & HEIGHT & SOLID BG */}
        <div className="flex-1 bg-slate-50 rounded-[1.5rem] border border-slate-200 focus-within:bg-white focus-within:shadow-[0_0_15px_rgba(139,147,255,0.15)] transition-all flex items-center px-4 py-3 min-h-[48px]">
          <textarea
            value={inputValue}
            onChange={(e) => setInputValue(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter' && !e.shiftKey) {
                e.preventDefault();
                handleSend();
              }
            }}
            placeholder="Nhắn tin..."
            disabled={disabled}
            rows={1}
            className="w-full bg-transparent border-none focus:ring-0 text-sm text-slate-700 placeholder:text-slate-400 resize-none max-h-24 custom-scrollbar leading-relaxed"
            style={{ minHeight: '24px' }}
          />
        </div>
        
        {/* Send Button */}
        <button 
          onClick={handleSend} 
          disabled={(!inputValue.trim() && !imagePreview) || disabled}
          className="w-12 h-10 mb-0.5 rounded-2xl bg-primary-gradient text-white shadow-lg shadow-[rgba(139,147,255,0.4)] flex items-center justify-center disabled:opacity-50 disabled:shadow-none active:scale-90 transition-all shrink-0 hover:shadow-xl hover:shadow-[rgba(139,147,255,0.6)]"
        >
          <i className="fa-solid fa-paper-plane text-sm"></i>
        </button>
      </div>
    </div>
  );
};

export default InputBar;