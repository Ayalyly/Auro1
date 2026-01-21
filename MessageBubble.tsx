import React, { useState } from 'react';
import { Message, Sender, Character, ThemeConfig } from '../types';

interface MessageBubbleProps {
  message: Message;
  character: Character;
  userAvatar: string;
  theme: ThemeConfig;
  onDelete: (id: string) => void;
  onEdit: (id: string, newText: string) => void;
  onRegenerate?: (messageId: string) => void;
  onVersionChange?: (messageId: string, direction: 'prev' | 'next') => void;
  onFork?: (messageId: string) => void; // NEW PROP
}

const MessageBubble: React.FC<MessageBubbleProps> = ({ message, character, userAvatar, theme, onDelete, onEdit, onRegenerate, onVersionChange, onFork }) => {
  const isAi = message.sender === Sender.AI;
  const isSystem = message.sender === Sender.SYSTEM;
  const isUser = message.sender === Sender.USER;
  const [isHovered, setIsHovered] = useState(false);
  const [isEditing, setIsEditing] = useState(false);
  const [editText, setEditText] = useState(message.text || '');
  const [isSpeaking, setIsSpeaking] = useState(false);

  // --- THINKING STATE ---
  if (message.isThinking) {
      return (
          <div className="flex w-full mb-3 justify-start animate-in slide-in-from-bottom-2 fade-in duration-300">
              <div className="flex w-full pr-4 items-end gap-2 flex-row">
                  <span className="text-[10px] text-slate-400 ml-1 mb-1 font-bold absolute -top-5 left-12">{character.name}</span>
                  <div className="flex flex-col items-start">
                       <div className="px-5 py-4 bg-white/60 backdrop-blur-sm rounded-[20px_20px_20px_4px] border border-white/50 shadow-sm flex items-center gap-1.5 min-w-[60px] justify-center">
                           <div className="typing-dot"></div>
                           <div className="typing-dot"></div>
                           <div className="typing-dot"></div>
                       </div>
                  </div>
              </div>
          </div>
      );
  }

  // --- BILL / TRANSFER RENDERING LOGIC ---
  const isTransferCommand = /\[(?:CHUYỂN_KHOẢN|TRANSFER):/i.test(message.text);
  const transferMatch = message.text.match(/\[(?:CHUYỂN_KHOẢN|TRANSFER):\s*([\d,.\s]+)/i);

  if ((isSystem || isTransferCommand) && transferMatch) {
      const amountStr = transferMatch[1];
      const displayAmount = amountStr.trim();
      const currencyMatch = message.text.match(/(?:Xu|VND|Gold|Coin|\$|Linh Thạch|Tệ|Yên)/i);
      const currency = currencyMatch ? currencyMatch[0] : (character.world?.currency || 'Xu');
      const isIncoming = (isSystem && message.text.includes(character.name)) || message.sender === Sender.AI;

      return (
          <div className={`flex w-full mb-6 px-4 ${isIncoming ? 'justify-start' : 'justify-end'}`}>
              <div className={`relative overflow-hidden rounded-[2rem] p-0 shadow-lg border w-64 animate-pop ${isIncoming ? 'bg-white border-emerald-100' : 'bg-white border-blue-100'}`}>
                  {/* Header Strip */}
                  <div className={`h-2 w-full bg-gradient-to-r ${isIncoming ? 'from-emerald-400 to-teal-500' : 'from-blue-500 to-indigo-600'}`}></div>
                  
                  <div className="p-5">
                      <div className="flex items-center justify-between mb-4">
                          <div className={`w-10 h-10 rounded-2xl flex items-center justify-center shadow-sm ${isIncoming ? 'bg-emerald-50 text-emerald-500' : 'bg-blue-50 text-blue-500'}`}>
                              <i className={`fa-solid ${isIncoming ? 'fa-arrow-down' : 'fa-paper-plane'} text-lg`}></i>
                          </div>
                          <span className={`text-[10px] font-black uppercase tracking-widest px-2 py-1 rounded-lg ${isIncoming ? 'bg-emerald-50 text-emerald-600' : 'bg-blue-50 text-blue-600'}`}>
                              {isIncoming ? 'BILL NHẬN' : 'BILL CHUYỂN'}
                          </span>
                      </div>

                      <div className="text-center mb-5">
                          <p className="text-[10px] text-slate-400 font-bold uppercase tracking-widest mb-1">Số tiền giao dịch</p>
                          <h3 className={`text-3xl font-black tracking-tighter ${isIncoming ? 'text-emerald-500' : 'text-slate-800'}`}>
                              {isIncoming ? '+' : '-'}{displayAmount}
                          </h3>
                          <p className="text-[10px] font-black text-slate-400 uppercase">{currency}</p>
                      </div>

                      <div className="border-t border-slate-50 pt-4 space-y-2">
                          <div className="flex justify-between text-[11px]">
                              <span className="text-slate-400 font-medium">Người gửi</span>
                              <span className="font-bold text-slate-700">{isIncoming ? character.name : 'Bạn (User)'}</span>
                          </div>
                          <div className="flex justify-between text-[11px]">
                              <span className="text-slate-400 font-medium">Người nhận</span>
                              <span className="font-bold text-slate-700">{isIncoming ? 'Bạn (User)' : character.name}</span>
                          </div>
                          <div className="flex justify-between text-[11px]">
                              <span className="text-slate-400 font-medium">Thời gian</span>
                              <span className="font-bold text-slate-700">{new Date(message.timestamp).toLocaleTimeString([], {hour:'2-digit', minute:'2-digit'})}</span>
                          </div>
                      </div>
                  </div>
                  
                  {/* Footer Decoration */}
                  <div className="bg-slate-50 p-2 text-center border-t border-slate-100">
                      <p className="text-[8px] text-slate-300 font-mono uppercase tracking-[0.2em]">Transaction ID: {message.id.slice(-6)}</p>
                  </div>
              </div>
          </div>
      );
  }

  if (isSystem) {
    return (
      <div className="flex justify-center my-6 px-4">
        <div className="bg-slate-50/80 backdrop-blur-sm px-4 py-1.5 rounded-full border border-slate-100 shadow-sm animate-in zoom-in duration-300">
          <span className="text-[10px] font-bold text-slate-400 flex items-center gap-2">
            <i className="fa-solid fa-sparkles text-amber-400"></i> {message.text}
          </span>
        </div>
      </div>
    );
  }

  // Safe rendering function
  const renderContent = (text: string) => {
    if (!text) return null;
    
    // Check gift syntax
    const giftMatch = text.match(/\[TẶNG:\s*(.*?)\s+(.*?)\]/);
    if (giftMatch) {
       const icon = giftMatch[1];
       const name = giftMatch[2];
       const remainingText = text.replace(/\[TẶNG:.*?\]/g, '').trim();
       
       return (
         <div className="flex flex-col gap-2">
            <div className="bg-gradient-to-r from-pink-50 to-rose-50 backdrop-blur p-3 rounded-xl border border-rose-100 flex items-center gap-3 shadow-sm relative overflow-hidden">
               <div className="absolute top-0 right-0 w-12 h-12 bg-rose-400/10 rounded-bl-full -mr-4 -mt-4"></div>
               <div className="w-10 h-10 bg-white rounded-full flex items-center justify-center text-2xl shadow-inner">{icon}</div>
               <div className="flex-1 z-10">
                  <p className="text-[9px] font-black text-rose-400 uppercase tracking-widest mb-0.5">Đã tặng món quà</p>
                  <p className="text-[11px] font-bold text-slate-800">{name}</p>
               </div>
            </div>
            {remainingText && <div className="whitespace-pre-wrap leading-relaxed text-[13px] text-slate-600 mt-1">{remainingText}</div>}
         </div>
       );
    }
    
    // Check usage syntax
    const useMatch = text.match(/\[SỬ_DỤNG:\s*(.*?)\s+(.*?)\]/);
    if (useMatch) {
       const icon = useMatch[1];
       const name = useMatch[2];
       const remainingText = text.replace(/\[SỬ_DỤNG:.*?\]/g, '').trim();
       
       return (
         <div className="flex flex-col gap-2">
            <div className="bg-slate-50 backdrop-blur p-3 rounded-xl border border-slate-200 flex items-center gap-3 shadow-sm relative overflow-hidden opacity-90">
               <div className="w-10 h-10 bg-white rounded-full flex items-center justify-center text-2xl shadow-inner grayscale-[30%]">{icon}</div>
               <div className="flex-1 z-10">
                  <p className="text-[9px] font-black text-slate-400 uppercase tracking-widest mb-0.5">Sử dụng / Khoe</p>
                  <p className="text-[11px] font-bold text-slate-700">{name}</p>
               </div>
            </div>
            {remainingText && <div className="whitespace-pre-wrap leading-relaxed text-[13px] text-slate-600 mt-1">{remainingText}</div>}
         </div>
       );
    }

    const parts = text.split(/("[^"]*")/g);

    return (
      <div className="whitespace-pre-wrap leading-relaxed text-[14px]">
        {parts.map((part, index) => {
          if (part.startsWith('"') && part.endsWith('"')) {
             return <span key={index} className="font-bold text-slate-800">{part}</span>;
          } else {
             return <span key={index}>{part}</span>;
          }
        })}
        {message.isEdited && <span className="text-[9px] text-slate-400/80 italic ml-1 select-none">(đã chỉnh sửa)</span>}
      </div>
    );
  };

  const copyToClipboard = () => {
    navigator.clipboard.writeText(message.text);
  };

  const handleSpeak = () => {
    if (isSpeaking) {
        window.speechSynthesis.cancel();
        setIsSpeaking(false);
    } else {
        const utterance = new SpeechSynthesisUtterance(message.text);
        utterance.lang = 'vi-VN'; // Set language to Vietnamese
        utterance.onend = () => setIsSpeaking(false);
        window.speechSynthesis.speak(utterance);
        setIsSpeaking(true);
    }
  };

  const hasVersions = message.versions && message.versions.length > 1;
  const currentVer = (message.currentVersionIndex || 0) + 1;
  const totalVer = message.versions?.length || 1;

  return (
    <div 
      className={`flex w-full mb-3 group transition-all ${isAi ? 'justify-start' : 'justify-end'}`}
      onMouseEnter={() => setIsHovered(true)}
      onMouseLeave={() => setIsHovered(false)}
    >
      <div className={`flex ${isAi ? 'w-full pr-4' : 'max-w-[85%]'} items-end gap-2 relative ${isAi ? 'flex-row' : 'flex-row-reverse'}`}>
        
        {!isAi && (
            <div className="shrink-0 mb-1">
                <img src={userAvatar} className="w-9 h-9 rounded-full object-cover border border-white shadow-sm" alt="avatar" />
            </div>
        )}
        
        <div className={`flex flex-col ${isAi ? 'items-start' : 'items-end'} w-full relative`}>
          {isAi && <span className="text-[10px] text-slate-400 ml-1 mb-1 font-bold">{character.name}</span>}

          <div className={`px-5 py-3.5 relative transition-all w-full shadow-sm ${isAi ? 'chat-bubble-ai text-slate-700' : 'chat-bubble-user'}`}>
            {message.image && message.image !== "GENERATING" && (
              <img src={message.image} className="rounded-lg mb-2 max-w-full h-auto border border-white/20" alt="attachment" />
            )}
            {message.image === "GENERATING" && (
              <div className="w-40 h-40 bg-slate-50 animate-pulse rounded-lg flex items-center justify-center mb-2 border border-dashed border-slate-200"><i className="fa-solid fa-paintbrush text-slate-300"></i></div>
            )}
            {isEditing ? (
              <div className="flex flex-col gap-2 min-w-[220px]">
                <textarea 
                  className="bg-white/50 p-2 text-slate-800 rounded-lg outline-none border border-slate-200 w-full text-xs focus:bg-white"
                  value={editText}
                  onChange={(e) => setEditText(e.target.value)}
                  rows={3}
                  autoFocus
                />
                <div className="flex justify-end gap-2">
                  <button onClick={() => setIsEditing(false)} className="text-[9px] text-slate-500 font-bold uppercase hover:text-slate-700">Huỷ</button>
                  <button onClick={() => { onEdit(message.id, editText); setIsEditing(false); }} className="text-[9px] text-blue-600 font-bold uppercase hover:text-blue-700">Lưu & Tạo lại</button>
                </div>
              </div>
            ) : (
              renderContent(message.text)
            )}
          </div>
          
          {/* VERSION NAVIGATION */}
          {hasVersions && isAi && !isEditing && (
              <div className="flex items-center gap-2 mt-1 px-1 text-slate-400 select-none">
                  <button 
                    onClick={() => onVersionChange?.(message.id, 'prev')}
                    disabled={currentVer <= 1}
                    className="hover:text-slate-600 disabled:opacity-30 transition-colors"
                  >
                      <i className="fa-solid fa-chevron-left text-[10px]"></i>
                  </button>
                  <span className="text-[9px] font-bold">{currentVer} / {totalVer}</span>
                  <button 
                    onClick={() => onVersionChange?.(message.id, 'next')}
                    disabled={currentVer >= totalVer}
                    className="hover:text-slate-600 disabled:opacity-30 transition-colors"
                  >
                      <i className="fa-solid fa-chevron-right text-[10px]"></i>
                  </button>
              </div>
          )}

          {/* ACTION TOOLBAR */}
          <div className={`flex gap-3 mt-1 px-1 transition-opacity ${isHovered && !isEditing ? 'opacity-100' : 'opacity-0 h-0 overflow-hidden'}`}>
            <button onClick={() => onDelete(message.id)} className="text-slate-300 hover:text-rose-400 transition-colors text-[10px]" title="Xoá"><i className="fa-solid fa-trash"></i></button>
            <button onClick={() => setIsEditing(true)} className="text-slate-300 hover:text-blue-400 transition-colors text-[10px]" title="Chỉnh sửa"><i className="fa-solid fa-pen"></i></button>
            <button onClick={copyToClipboard} className="text-slate-300 hover:text-emerald-400 transition-colors text-[10px]" title="Copy"><i className="fa-solid fa-copy"></i></button>
            
            <button onClick={handleSpeak} className={`text-[10px] transition-colors ${isSpeaking ? 'text-indigo-500 animate-pulse' : 'text-slate-300 hover:text-indigo-400'}`} title="Đọc">
                <i className={`fa-solid ${isSpeaking ? 'fa-volume-high' : 'fa-volume-low'}`}></i>
            </button>
            
            {/* BRANCH FORK BUTTON */}
            {onFork && (
                <button onClick={() => onFork(message.id)} className="text-slate-300 hover:text-purple-400 transition-colors text-[10px]" title="Rẽ nhánh từ đây">
                    <i className="fa-solid fa-code-branch"></i>
                </button>
            )}

            {isAi && onRegenerate && (
              <button onClick={() => onRegenerate(message.id)} className="text-slate-300 hover:text-amber-400 transition-colors text-[10px]" title="Tạo lại câu trả lời"><i className="fa-solid fa-rotate-right"></i></button>
            )}
            <span className="text-[9px] text-slate-300 ml-auto">{new Date(message.timestamp).toLocaleTimeString([], {hour: '2-digit', minute:'2-digit'})}</span>
          </div>
        </div>
      </div>
    </div>
  );
};

export default MessageBubble;