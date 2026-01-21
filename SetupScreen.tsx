
import React, { useState, useRef, useEffect } from 'react';
import { Character, InventoryItem, Relation, ShopNPC, UserProfile, Property, AuroCardData } from '../types';
import { GeminiService } from '../services/geminiService';

interface SetupScreenProps {
  onComplete: (
    character: Character, 
    userProfile: Partial<UserProfile>,
    userInventory: InventoryItem[], 
    userProperties: Property[],
    currencyName: string
  ) => void;
  initialData?: any; 
  t: (key: string) => string;
  currentLang?: 'vi' | 'en';
  onCheckPublicCard: (token: string) => Promise<AuroCardData | null>; // NEW PROP
}

const TIPS = [
    "🌳 Mỗi lựa chọn có thể tạo ra một nhánh cốt truyện mới – không nhánh nào bị mất.",
    "🔍 Bạn có thể tìm nhánh bằng từ khóa trong tin nhắn nếu không nhớ rõ mình đã rẽ ở đâu.",
    "🧵 Mỗi nhánh là một dòng thời gian riêng, cảm xúc và sự kiện không bị lẫn.",
    "🗣️ NPC có thể tự đăng bài trong diễn đàn để phản ánh diễn biến thế giới.",
    "💬 Các NPC sẽ vào bình luận, tranh luận hoặc bu đú trong diễn đàn như một xã hội thật.",
    "👀 Bạn có thể xem lén tin nhắn riêng của nhân vật nếu câu chuyện cho phép.",
    "🎒 Mỗi nhân vật đều có túi đồ riêng, vật phẩm có thể được trao đổi trong chat.",
    "✨ Hành động trong chat có thể làm thay đổi túi đồ (tặng – mất – sử dụng).",
    "📱 Khi nhân vật đủ yêu bạn, họ có thể đặt ảnh bạn làm hình nền điện thoại.",
    "❤️ Cảm xúc của nhân vật phát triển theo thời gian, không reset theo mỗi cuộc trò chuyện."
];

// NEW: Generation Steps
const GENERATION_STEPS = [
    "🧬 Phân tích dữ liệu nhân vật & người chơi...",
    "🌍 Dệt bối cảnh thế giới...",
    "👥 Triệu hồi NPC nền...",
    "🧠 Gán tính cách & mối quan hệ NPC...",
    "🛒 Khởi tạo shop & hệ thống vật phẩm...",
    "📦 Tạo túi đồ ban đầu...",
    "🧵 Liên kết các nhánh cốt truyện...",
    "💾 Lưu trữ dữ liệu lên cloud...",
    "✨ Hoàn tất thế giới..."
];

export default function SetupScreen({ onComplete, initialData, t, currentLang = 'vi', onCheckPublicCard }: SetupScreenProps) {
  const [step, setStep] = useState<1 | 2>(1);
  const [charName, setCharName] = useState('');
  const [charOpening, setCharOpening] = useState('');
  const [charDesc, setCharDesc] = useState('');
  const [charAppearance, setCharAppearance] = useState('');
  
  const [charAvatar, setCharAvatar] = useState(`https://api.dicebear.com/7.x/notionists/svg?seed=${Math.random()}`);
  const [charImgError, setCharImgError] = useState(false);
  const [analyzingChar, setAnalyzingChar] = useState(false);
  
  const [userName, setUserName] = useState('');
  const [userDesc, setUserDesc] = useState('');
  const [userAvatar, setUserAvatar] = useState(`https://api.dicebear.com/7.x/notionists/svg?seed=${Math.random()}`);
  const [userAppearance, setUserAppearance] = useState('');
  const [userImgError, setUserImgError] = useState(false);
  const [analyzingUser, setAnalyzingUser] = useState(false);
  
  const [worldSetting, setWorldSetting] = useState('');
  const [suggestingWorld, setSuggestingWorld] = useState(false);
  
  const [loadingField, setLoadingField] = useState<string | null>(null);

  // New Generation Logic States
  const [isGenerating, setIsGenerating] = useState(false);
  const [currentStepIndex, setCurrentStepIndex] = useState(0);
  const [currentTipIndex, setCurrentTipIndex] = useState(0);
  const [generatedContext, setGeneratedContext] = useState<any>(null);
  const [isReady, setIsReady] = useState(false);
  
  const [showPasteModal, setShowPasteModal] = useState(false);
  const [pastedText, setPastedText] = useState('');

  // AURO CARD IMPORT STATE
  const [showCardImport, setShowCardImport] = useState(false);
  const [cardToken, setCardToken] = useState('');
  const [scannedCard, setScannedCard] = useState<AuroCardData | null>(null);
  const [checkingCard, setCheckingCard] = useState(false);
  const [isSummoning, setIsSummoning] = useState(false); // NEW: Summon Effect State

  const charFileInputRef = useRef<HTMLInputElement>(null);
  const userFileInputRef = useRef<HTMLInputElement>(null);
  const importInputRef = useRef<HTMLInputElement>(null);
  const docInputRef = useRef<HTMLInputElement>(null);
  const qrInputRef = useRef<HTMLInputElement>(null); // NEW: QR Input Ref
  const geminiRef = useRef(new GeminiService());

  useEffect(() => {
    if (initialData) {
        if (initialData.character) {
            setCharName(initialData.character.name || '');
            setCharDesc(initialData.character.description || '');
            setCharOpening(initialData.character.openingMessage || '');
            if (initialData.character.avatar) setCharAvatar(initialData.character.avatar);
        }
        if (initialData.user) {
            setUserName(initialData.user.name || '');
            setUserDesc(initialData.user.description || '');
            if (initialData.user.avatar) setUserAvatar(initialData.user.avatar);
            if (initialData.user.appearance) setUserAppearance(initialData.user.appearance);
        }
        if (initialData.worldSetting) {
            setWorldSetting(initialData.worldSetting);
        }
    }
  }, [initialData]);

  // Tip Rotation Logic
  useEffect(() => {
      let interval: any;
      if (isGenerating && !isReady) {
          interval = setInterval(() => {
              setCurrentTipIndex(prev => (prev + 1) % TIPS.length);
          }, 3500); // 3.5 seconds per tip
      }
      return () => clearInterval(interval);
  }, [isGenerating, isReady]);

  const handleCharImage = (e: any) => {
    const file = e.target.files[0];
    if (file) {
      const reader = new FileReader();
      reader.onloadend = async () => {
         const base64 = reader.result as string;
         setCharAvatar(base64);
         setCharImgError(false);
         setAnalyzingChar(true);
         geminiRef.current.analyzeImage(base64, 'Character')
           .then(res => { if(res) setCharAppearance(res); }) 
           .finally(() => setAnalyzingChar(false));
      };
      reader.readAsDataURL(file);
    }
  };

  const handleUserImage = async (e: any) => {
    const file = e.target.files[0];
    if (file) {
      const reader = new FileReader();
      reader.onloadend = async () => {
        const base64 = reader.result as string;
        setUserAvatar(base64);
        setUserImgError(false);
        setAnalyzingUser(true);
        geminiRef.current.analyzeImage(base64, 'User')
           .then(res => { if(res) setUserAppearance(res); }) 
           .finally(() => setAnalyzingUser(false));
      };
      reader.readAsDataURL(file);
    }
  };

  const handleSuggestWorld = async () => {
      if (!charName || !userName) return alert("Vui lòng nhập tên Nhân vật và Tên bạn trước!");
      setSuggestingWorld(true);
      try {
          const suggestion = await geminiRef.current.suggestWorldSetting(charName, charDesc, userName, userDesc);
          setWorldSetting(suggestion);
      } catch (e) {
          setWorldSetting("Thế giới hiện đại.");
      } finally {
          setSuggestingWorld(false);
      }
  };

  const triggerSuggestion = async (type: 'charName' | 'charDesc' | 'charOpening' | 'userName' | 'userDesc' | 'userAppearance', setter: (val: string) => void, contextStr: string = '') => {
      setLoadingField(type);
      try {
          const result = await geminiRef.current.suggestSetupField(type, contextStr);
          if (result) setter(result);
      } catch (e) { console.error(e); } finally { setLoadingField(null); }
  };

  const handleInternalImport = (e: React.ChangeEvent<HTMLInputElement>) => {
      const file = e.target.files?.[0];
      if (!file) return;
      const reader = new FileReader();
      reader.onload = (event) => {
          try {
              const data = JSON.parse(event.target?.result as string);
              if (data.character) {
                  setCharName(data.character.name || '');
                  setCharDesc(data.character.description || '');
                  setCharOpening(data.character.openingMessage || '');
                  if(data.character.avatar) setCharAvatar(data.character.avatar);
                  if(data.user) {
                      setUserName(data.user.name || '');
                      setUserDesc(data.user.description || '');
                      if(data.user.avatar) setUserAvatar(data.user.avatar);
                      if(data.user.appearance) setUserAppearance(data.user.appearance);
                  }
                  alert("Đã nhập dữ liệu! Bạn có thể chỉnh sửa trước khi Tiếp tục.");
              }
          } catch (err) { alert("Lỗi file JSON"); }
      };
      reader.readAsText(file);
      e.target.value = '';
  };

  const handleDocImport = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    // Use a temp loading state text if needed, but here we just reuse the generating UI or keep simple alert
    setIsGenerating(true);
    setCurrentStepIndex(0); // Reset

    try {
        const arrayBuffer = await file.arrayBuffer();
        const mammoth = (window as any).mammoth;
        if (!mammoth) {
            alert("Lỗi: Thư viện đọc DOCX chưa tải xong. Vui lòng thử lại sau.");
            setIsGenerating(false);
            return;
        }

        const result = await mammoth.extractRawText({ arrayBuffer: arrayBuffer });
        const text = result.value;
        
        if (!text || text.trim().length === 0) {
            alert("File không có nội dung văn bản.");
            setIsGenerating(false);
            return;
        }

        const parsed = await geminiRef.current.parseCharacterDocument(text, currentLang);
        
        if (parsed.name) setCharName(parsed.name);
        if (parsed.description) setCharDesc(parsed.description);
        if (parsed.openingMessage) setCharOpening(parsed.openingMessage);
        if (parsed.appearance) setCharAppearance(parsed.appearance);
        
        alert("Đã trích xuất thông tin từ file DOCX!");

    } catch (error) {
        console.error("Doc Import Error", error);
        alert("Lỗi khi đọc file DOC/DOCX.");
    } finally {
        setIsGenerating(false);
        if (e.target) e.target.value = '';
    }
  };

  const handlePasteImport = async () => {
      if (!pastedText.trim()) {
          alert("Vui lòng dán nội dung văn bản.");
          return;
      }
      
      setShowPasteModal(false);
      setIsGenerating(true);
      setCurrentStepIndex(0);

      try {
          const parsed = await geminiRef.current.parseCharacterDocument(pastedText, currentLang);
          if (parsed.name) setCharName(parsed.name);
          if (parsed.description) setCharDesc(parsed.description);
          if (parsed.openingMessage) setCharOpening(parsed.openingMessage);
          if (parsed.appearance) setCharAppearance(parsed.appearance);
          alert("Đã trích xuất thông tin thành công!");
          setPastedText('');
      } catch (error) {
          alert("Lỗi khi phân tích văn bản.");
      } finally {
          setIsGenerating(false);
      }
  };

  // --- NEW: CARD IMPORT LOGIC ---
  const handleCheckCard = async () => {
      if (!cardToken.trim()) return;
      setCheckingCard(true);
      try {
          const cardData = await onCheckPublicCard(cardToken);
          if (cardData && cardData.fullCharacterData) {
              setScannedCard(cardData);
          } else {
              alert("Không tìm thấy thẻ bài hoặc token không hợp lệ.");
          }
      } catch (e) {
          alert("Lỗi kết nối. Vui lòng kiểm tra mạng.");
      } finally {
          setCheckingCard(false);
      }
  };

  // --- NEW: QR SCANNING LOGIC ---
  const handleQRImage = (e: React.ChangeEvent<HTMLInputElement>) => {
      const file = e.target.files?.[0];
      if (!file) return;
      
      const reader = new FileReader();
      reader.onload = (event) => {
          const img = new Image();
          img.onload = () => {
              const canvas = document.createElement('canvas');
              canvas.width = img.width;
              canvas.height = img.height;
              const ctx = canvas.getContext('2d');
              if (ctx) {
                  ctx.drawImage(img, 0, 0);
                  const imageData = ctx.getImageData(0, 0, canvas.width, canvas.height);
                  const jsQR = (window as any).jsQR;
                  
                  if (!jsQR) {
                      alert("Lỗi: Thư viện quét mã chưa tải xong.");
                      return;
                  }

                  const code = jsQR(imageData.data, imageData.width, imageData.height);
                  if (code) {
                      setCardToken(code.data);
                      // Auto-check if token found? Optional. Let user verify first.
                  } else {
                      alert("Không tìm thấy mã QR trong ảnh. Vui lòng thử ảnh khác rõ nét hơn.");
                  }
              }
          };
          img.src = event.target?.result as string;
      };
      reader.readAsDataURL(file);
      e.target.value = '';
  };

  // Trigger the visual summon effect, then apply data
  const handleTriggerSummon = () => {
      setIsSummoning(true);
      // Wait for 3 seconds of animation then apply
      setTimeout(() => {
          applyCardData();
          setIsSummoning(false);
      }, 3000);
  };

  const applyCardData = () => {
      if (!scannedCard || !scannedCard.fullCharacterData) return;
      const char = scannedCard.fullCharacterData;
      setCharName(char.name);
      setCharDesc(char.description);
      setCharOpening(char.openingMessage);
      setCharAvatar(char.avatar);
      setScannedCard(null);
      setCardToken('');
      setShowCardImport(false);
      // Removed alert to make flow smoother after summon animation
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (step === 1) { setStep(2); return; }
    
    setIsGenerating(true);
    setIsReady(false);
    setCurrentStepIndex(0);
    
    // Timer to simulate progress steps
    const stepInterval = setInterval(() => {
        setCurrentStepIndex(prev => {
            // Only advance if not at the very end
            if (prev < GENERATION_STEPS.length - 2) return prev + 1;
            return prev;
        });
    }, 2500); 

    try {
      // Call Service without fallback
      const context = await geminiRef.current.generateInitialContext(charName, charDesc, userName, userDesc, worldSetting);
      
      // Stop interval and finalize
      clearInterval(stepInterval);
      setGeneratedContext(context);
      setCurrentStepIndex(GENERATION_STEPS.length - 1); // Jump to "Finalizing"
      setIsReady(true);
    } catch (error) {
      console.error("Error generating context:", error);
      clearInterval(stepInterval);
      alert("Kiến tạo thế giới thất bại. AI chưa sẵn sàng. Vui lòng thử lại!");
      setIsGenerating(false);
      setGeneratedContext(null);
    }
  };

  const handleStartWorld = () => {
      if (generatedContext) {
          completeSetup(generatedContext);
      }
  };

  const completeSetup = (context: any) => {
      let relations = context.relations || [];
      // Only append default relations if array is STRICTLY empty. 
      // This prevents duplicating defaults when AI returns valid data (even if just 1 item).
      if (relations.length === 0) {
          relations = [
              { id: 'rel_auto_1', name: 'Ông Hàng Xóm (50t)', type: 'Người quen', description: 'Ông chú vui tính, hay kể chuyện xưa.', affinityWithChar: 60, avatar: 'https://api.dicebear.com/7.x/notionists/svg?seed=Neighbor' },
              { id: 'rel_auto_2', name: 'Kẻ Ghen Ghét (25t)', type: 'Kẻ thù', description: 'Luôn đố kỵ với thành công của bạn.', affinityWithChar: -40, avatar: 'https://api.dicebear.com/7.x/notionists/svg?seed=Enemey' },
              { id: 'rel_auto_3', name: 'Bạn Thân (22t)', type: 'Bạn bè', description: 'Người luôn lắng nghe và ủng hộ.', affinityWithChar: 75, avatar: 'https://api.dicebear.com/7.x/notionists/svg?seed=BestFriend' }
          ];
      }

      let shopNPCs = context.shopNPCs || [];
      // Strictly check for empty to avoid duplication
      if (shopNPCs.length === 0) {
          shopNPCs = [
              { id: 'npc_auto_1', name: 'Thương Nhân', specialty: 'Đồ hiếm', personality: 'Kỳ quặc', greeting: 'Mua gì không?', avatar: 'https://api.dicebear.com/7.x/notionists/svg?seed=Merchant' },
              { id: 'npc_auto_2', name: 'Tạp Hóa', specialty: 'Nhu yếu phẩm', personality: 'Vui vẻ', greeting: 'Chào hàng xóm!', avatar: 'https://api.dicebear.com/7.x/notionists/svg?seed=Shopkeeper' }
          ];
      }

      const finalCharDesc = charAppearance.trim() 
          ? `${charDesc}\n\n(Ngoại hình: ${charAppearance})`
          : charDesc;

      const newChar: Character = {
        name: charName,
        description: finalCharDesc,
        openingMessage: charOpening,
        avatar: charAvatar,
        relationshipScore: initialData?.character?.relationshipScore || 10,
        maxScore: 100,
        status: 'Người lạ',
        hearts: 5,
        money: context.charMoney || 999999999, 
        inventory: context.charInventory || [],
        properties: context.charProperties || [],
        transactions: [],
        socialPosts: [],
        notifications: [],
        mood: 'Hạnh phúc',
        behavior: { jealousy: 2, possessiveness: 3, initiative: 5, lying: 1, sarcasm: 2, romantic: 4, stoic: 3 },
        diary: [],
        memories: initialData?.character?.memories || [],
        relations: relations,
        world: {
           currency: context.currencyName || 'Xu',
           shopNPCs: shopNPCs,
           shopItems: context.shopItems || []
        }
      };

      const partialUser: Partial<UserProfile> = {
          name: userName,
          description: userDesc,
          avatar: userAvatar,
          appearance: userAppearance,
          money: context.userMoney || 1000,
          transactions: [] 
      };

      onComplete(newChar, partialUser, context.userInventory || [], context.userProperties || [], context.currencyName || 'Xu');
  };

  if (isGenerating) {
    // ... Generating UI (Unchanged)
    return (
      <div className="h-full w-full flex flex-col items-center justify-center relative overflow-hidden bg-slate-900 z-50">
        {/* ... (Keep existing generating UI) ... */}
        <div className="absolute inset-0 bg-[url('https://www.transparenttextures.com/patterns/stardust.png')] opacity-30 animate-pulse"></div>
        <div className="absolute inset-0 bg-gradient-to-b from-indigo-900/50 to-purple-900/50"></div>
        <div className="relative mb-8">
            <div className="w-20 h-20 bg-gradient-to-br from-indigo-500 to-purple-600 rounded-full flex items-center justify-center shadow-[0_0_50px_rgba(99,102,241,0.6)] animate-pulse relative z-10">
                {isReady ? <i className="fa-solid fa-check text-4xl text-white animate-bounce"></i> : <i className="fa-solid fa-cube text-3xl text-white animate-float"></i>}
            </div>
        </div>
        <h2 className="text-2xl font-black text-transparent bg-clip-text bg-gradient-to-r from-indigo-300 to-purple-300 uppercase tracking-[0.2em] text-center mb-2 animate-in fade-in slide-in-from-bottom-2">
            AURO WORLD
        </h2>
        <p className="text-xs font-mono text-indigo-400 uppercase tracking-widest mb-6 animate-pulse min-h-[20px]">
            {GENERATION_STEPS[currentStepIndex]}
        </p>
        {!isReady && (
            <div className="w-full max-w-[320px] bg-white/5 border border-white/10 p-4 rounded-2xl backdrop-blur-sm mb-6 min-h-[80px] flex items-center justify-center relative overflow-hidden animate-in fade-in duration-500">
                <p className="text-[11px] text-slate-300 text-center font-medium leading-relaxed">{TIPS[currentTipIndex]}</p>
            </div>
        )}
        {isReady && (
            <button 
                onClick={handleStartWorld} 
                className="group relative px-10 py-4 bg-gradient-to-r from-indigo-500 to-purple-600 rounded-2xl text-xs font-black text-white uppercase tracking-widest shadow-[0_0_30px_rgba(99,102,241,0.5)] hover:shadow-[0_0_50px_rgba(99,102,241,0.8)] hover:scale-105 transition-all animate-in zoom-in"
            >
                <span className="relative flex items-center gap-2">
                    BẮT ĐẦU THẾ GIỚI <i className="fa-solid fa-arrow-right"></i>
                </span>
            </button>
        )}
      </div>
    );
  }

  return (
    <div className="h-full flex flex-col items-center justify-center p-4 bg-gradient-to-br from-indigo-50 via-purple-50 to-pink-50 overflow-y-auto custom-scrollbar animate-gradient-xy">
      <div className="w-full max-w-[360px] glass-panel rounded-[32px] shadow-2xl p-6 sm:p-8 space-y-6 animate-in zoom-in-95 duration-500 border border-white/50 relative">
        <div className="text-center">
          <h1 className="text-3xl font-black bg-gradient-to-r from-indigo-500 to-purple-600 bg-clip-text text-transparent italic tracking-tighter">AURO AI</h1>
          <p className="text-[9px] text-slate-400 font-bold uppercase tracking-[0.3em] mt-1">{step === 1 ? t('setup.step1') : t('setup.step2')}</p>
        </div>
        
        {/* Main Form Area */}
        <form onSubmit={handleSubmit} className="space-y-5">
          {step === 1 ? (
             <>
                <div className="flex justify-center -mt-2 mb-2 gap-1.5 flex-wrap">
                    <input type="file" ref={importInputRef} className="hidden" accept=".json" onChange={handleInternalImport} />
                    <button type="button" onClick={() => importInputRef.current?.click()} className="flex items-center gap-1.5 px-3 py-2 bg-white/50 border border-indigo-100 rounded-xl text-[9px] font-black text-indigo-500 uppercase hover:bg-white transition-all shadow-sm">
                        <i className="fa-solid fa-file-import"></i> JSON
                    </button>

                    <input type="file" ref={docInputRef} className="hidden" accept=".docx" onChange={handleDocImport} />
                    <button type="button" onClick={() => docInputRef.current?.click()} className="flex items-center gap-1.5 px-3 py-2 bg-white/50 border border-blue-100 rounded-xl text-[9px] font-black text-blue-500 uppercase hover:bg-white transition-all shadow-sm">
                        <i className="fa-solid fa-file-word"></i> DOCX
                    </button>

                    <button type="button" onClick={() => setShowPasteModal(true)} className="flex items-center gap-1.5 px-3 py-2 bg-white/50 border border-emerald-100 rounded-xl text-[9px] font-black text-emerald-500 uppercase hover:bg-white transition-all shadow-sm">
                        <i className="fa-solid fa-align-left"></i> Văn bản
                    </button>

                    {/* NEW: AURO CARD IMPORT BUTTON */}
                    <button type="button" onClick={() => setShowCardImport(true)} className="flex items-center gap-1.5 px-3 py-2 bg-gradient-to-r from-indigo-500 to-purple-500 text-white border border-transparent rounded-xl text-[9px] font-black uppercase hover:shadow-lg transition-all shadow-sm">
                        <i className="fa-solid fa-address-card"></i> Auro Card
                    </button>
                </div>

                <div className="flex flex-col items-center">
                    <div className="relative group cursor-pointer active:scale-95 transition-transform" onClick={() => charFileInputRef.current?.click()}>
                        {charImgError ? (<div className="w-24 h-24 rounded-[2rem] bg-indigo-100 flex items-center justify-center border-4 border-white shadow-xl"><i className="fa-solid fa-user-astronaut text-4xl text-indigo-400"></i></div>) : (<img src={charAvatar} onError={() => setCharImgError(true)} className="w-24 h-24 rounded-[2rem] object-cover border-4 border-white shadow-xl bg-white" />)}
                        {analyzingChar && (<div className="absolute inset-0 bg-black/50 rounded-[2rem] flex items-center justify-center z-10 backdrop-blur-sm"><i className="fa-solid fa-wand-magic-sparkles fa-spin text-white text-xl"></i></div>)}
                        <div className="absolute inset-0 bg-black/20 rounded-[2rem] flex items-center justify-center opacity-0 hover:opacity-100 transition-opacity backdrop-blur-sm"><i className="fa-solid fa-camera text-white text-xl drop-shadow-md"></i></div>
                        <input type="file" ref={charFileInputRef} className="hidden" onChange={handleCharImage} />
                    </div>
                    {analyzingChar && <p className="text-[9px] text-indigo-500 font-bold uppercase mt-2 animate-pulse">{t('setup.analyzing')}</p>}
                </div>
                
                {/* ... Rest of Step 1 Fields (unchanged) ... */}
                <div className="relative animate-in slide-in-from-top-2">
                    <label className="text-[9px] font-black text-indigo-400 uppercase ml-2 tracking-widest mb-1 block">Ngoại hình (Appearance)</label>
                    <textarea className="w-full px-4 py-3 bg-indigo-50/50 border border-white rounded-2xl focus:ring-2 focus:ring-indigo-200 outline-none h-16 text-xs font-medium text-slate-600 resize-none custom-scrollbar placeholder-slate-400" value={charAppearance} onChange={e => setCharAppearance(e.target.value)} placeholder="Mô tả ngoại hình hoặc AI tự phân tích từ ảnh..." />
                </div>
                <div className="space-y-4 animate-in slide-in-from-right duration-300">
                    <div>
                        <div className="flex justify-between items-center mb-1">
                            <label className="text-[9px] font-black text-indigo-400 uppercase ml-2 tracking-widest">{t('setup.char_name')}</label>
                            <button type="button" onClick={() => triggerSuggestion('charName', setCharName)} className="text-[8px] font-bold text-indigo-500 hover:text-indigo-700 uppercase bg-indigo-50 px-2 py-0.5 rounded-full transition-colors"><i className="fa-solid fa-wand-magic-sparkles"></i> AI</button>
                        </div>
                        <input className="w-full px-4 py-3 bg-white/60 border border-white rounded-2xl focus:ring-2 focus:ring-indigo-200 outline-none text-sm font-bold text-slate-700" value={charName} onChange={e => setCharName(e.target.value)} required placeholder="..." />
                    </div>
                    <div>
                        <div className="flex justify-between items-center mb-1">
                            <label className="text-[9px] font-black text-indigo-400 uppercase ml-2 tracking-widest">{t('setup.char_desc')}</label>
                            <button type="button" onClick={() => triggerSuggestion('charDesc', setCharDesc, charName)} className="text-[8px] font-bold text-indigo-500 hover:text-indigo-700 uppercase bg-indigo-50 px-2 py-0.5 rounded-full transition-colors"><i className="fa-solid fa-wand-magic-sparkles"></i> AI</button>
                        </div>
                        <textarea className="w-full px-4 py-3 bg-white/60 border border-white rounded-2xl focus:ring-2 focus:ring-indigo-200 outline-none h-28 text-xs font-medium text-slate-600 resize-none custom-scrollbar" value={charDesc} onChange={e => setCharDesc(e.target.value)} required placeholder="..." />
                    </div>
                    <div>
                        <div className="flex justify-between items-center mb-1">
                            <label className="text-[9px] font-black text-indigo-400 uppercase ml-2 tracking-widest">{t('setup.char_open')}</label>
                            <button type="button" onClick={() => triggerSuggestion('charOpening', setCharOpening, charName)} className="text-[8px] font-bold text-indigo-500 hover:text-indigo-700 uppercase bg-indigo-50 px-2 py-0.5 rounded-full transition-colors"><i className="fa-solid fa-wand-magic-sparkles"></i> AI</button>
                        </div>
                        <textarea className="w-full px-4 py-3 bg-white/60 border border-white rounded-2xl focus:ring-2 focus:ring-indigo-200 outline-none h-16 text-xs font-medium text-slate-600 resize-none custom-scrollbar" value={charOpening} onChange={e => setCharOpening(e.target.value)} required placeholder="..." />
                    </div>
                </div>
                <button type="submit" className="w-full py-4 bg-gradient-to-r from-indigo-500 to-purple-600 text-white font-black rounded-2xl shadow-xl uppercase text-[10px] mt-4 hover:shadow-2xl active:scale-95 transition-all">{t('setup.btn.next')} <i className="fa-solid fa-arrow-right ml-1"></i></button>
             </>
          ) : (
             <>
                {/* ... Step 2 Fields (unchanged) ... */}
                <div className="flex flex-col items-center">
                    <div className="relative group cursor-pointer active:scale-95 transition-transform" onClick={() => userFileInputRef.current?.click()}>
                        {userImgError ? (<div className="w-24 h-24 rounded-[2rem] bg-pink-100 flex items-center justify-center border-4 border-white shadow-xl"><i className="fa-solid fa-user-check text-4xl text-pink-400"></i></div>) : (<img src={userAvatar} onError={() => setUserImgError(true)} className="w-24 h-24 rounded-[2rem] object-cover border-4 border-white shadow-xl bg-white" />)}
                        <input type="file" ref={userFileInputRef} className="hidden" onChange={handleUserImage} />
                    </div>
                </div>
                <div className="space-y-4 animate-in slide-in-from-right duration-300">
                    <div>
                        <label className="text-[9px] font-black text-pink-400 uppercase ml-2 tracking-widest">{t('setup.user_name')}</label>
                        <input className="w-full px-4 py-3 bg-white/60 border border-white rounded-2xl focus:ring-2 focus:ring-pink-200 outline-none text-sm font-bold text-slate-700" value={userName} onChange={e => setUserName(e.target.value)} required placeholder="..." />
                    </div>
                    <div>
                        <label className="text-[9px] font-black text-pink-400 uppercase ml-2 tracking-widest">Ngoại hình</label>
                        <textarea className="w-full px-4 py-3 bg-pink-50/50 border border-white rounded-2xl focus:ring-2 focus:ring-pink-200 outline-none h-16 text-xs font-medium text-slate-600 resize-none custom-scrollbar" value={userAppearance} onChange={e => setUserAppearance(e.target.value)} placeholder="..." />
                    </div>
                    <div>
                        <label className="text-[9px] font-black text-pink-400 uppercase ml-2 tracking-widest">{t('setup.user_desc')}</label>
                        <textarea className="w-full px-4 py-3 bg-white/60 border border-white rounded-2xl focus:ring-2 focus:ring-pink-200 outline-none h-20 text-xs font-medium text-slate-600 resize-none custom-scrollbar" value={userDesc} onChange={e => setUserDesc(e.target.value)} required placeholder="..." />
                    </div>
                    <div>
                        <label className="text-[9px] font-black text-amber-500 uppercase ml-2 tracking-widest">{t('setup.world_context')}</label>
                        <textarea className="w-full px-4 py-3 bg-amber-50/50 border border-white rounded-2xl focus:ring-2 focus:ring-amber-200 outline-none h-16 text-xs font-medium text-slate-600 resize-none custom-scrollbar" value={worldSetting} onChange={e => setWorldSetting(e.target.value)} placeholder="..." />
                    </div>
                </div>
                <button type="submit" className="w-full py-4 bg-gradient-to-r from-pink-500 to-rose-500 text-white font-black rounded-2xl shadow-xl uppercase text-[10px] mt-4 hover:shadow-2xl active:scale-95 transition-all">{t('setup.btn.finish')} <i className="fa-solid fa-check ml-1"></i></button>
             </>
          )}
        </form>

        {showPasteModal && (
            <div className="absolute inset-0 z-50 bg-black/60 backdrop-blur-sm flex items-center justify-center p-4 animate-in fade-in">
                {/* ... Paste Modal (unchanged) ... */}
                <div className="bg-white w-full rounded-2xl p-5 shadow-2xl animate-in zoom-in-95">
                    <textarea className="w-full h-40 bg-slate-50 border border-slate-200 rounded-xl p-3 text-xs text-slate-700 outline-none mb-3" value={pastedText} onChange={e => setPastedText(e.target.value)} />
                    <div className="flex gap-2 justify-end">
                        <button onClick={() => setShowPasteModal(false)} className="px-4 py-2 bg-slate-100 text-slate-500 rounded-xl text-[10px] font-bold uppercase">Huỷ</button>
                        <button onClick={handlePasteImport} className="px-4 py-2 bg-emerald-500 text-white rounded-xl text-[10px] font-bold uppercase">Phân tích</button>
                    </div>
                </div>
            </div>
        )}

        {/* --- NEW: AURO CARD IMPORT MODAL (UPDATED UI) --- */}
        {showCardImport && (
            <div className="fixed inset-0 z-50 bg-black/90 backdrop-blur-md flex items-center justify-center animate-in fade-in p-4">
                <div className="w-full max-w-sm bg-white rounded-3xl overflow-hidden shadow-2xl animate-in zoom-in-95 relative flex flex-col max-h-[85vh]">
                    
                    {!scannedCard ? (
                        // SCAN / INPUT MODE
                        <div className="p-6 overflow-y-auto">
                            <div className="text-center mb-6">
                                <div className="w-16 h-16 bg-indigo-500 text-white rounded-2xl flex items-center justify-center text-3xl shadow-lg mx-auto mb-3">
                                    <i className="fa-solid fa-address-card"></i>
                                </div>
                                <h3 className="text-lg font-black text-slate-800 uppercase">Nhập Auro Card</h3>
                                <p className="text-[10px] text-slate-500 mt-1">Quét ảnh thẻ bài hoặc nhập Token ID để triệu hồi nhân vật.</p>
                            </div>
                            
                            <div className="space-y-3">
                                <button 
                                    onClick={() => qrInputRef.current?.click()}
                                    className="w-full py-3 bg-white border-2 border-dashed border-indigo-200 text-indigo-500 rounded-2xl font-bold uppercase text-[10px] hover:bg-indigo-50 hover:border-indigo-300 transition-all flex items-center justify-center gap-2"
                                >
                                    <i className="fa-solid fa-camera"></i> Chọn ảnh thẻ bài (QR)
                                </button>
                                <input type="file" ref={qrInputRef} className="hidden" accept="image/*" onChange={handleQRImage} />

                                <div className="relative flex items-center gap-2 my-2">
                                    <div className="h-[1px] bg-slate-100 flex-1"></div>
                                    <span className="text-[9px] text-slate-400 font-bold uppercase">HOẶC</span>
                                    <div className="h-[1px] bg-slate-100 flex-1"></div>
                                </div>

                                <input 
                                    className="w-full p-4 bg-slate-100 rounded-2xl text-center text-sm font-mono font-bold outline-none focus:ring-2 focus:ring-indigo-300 uppercase tracking-widest placeholder:normal-case placeholder:text-slate-400"
                                    placeholder="Dán Token ID vào đây..."
                                    value={cardToken}
                                    onChange={e => setCardToken(e.target.value)}
                                />
                                <button 
                                    onClick={handleCheckCard}
                                    disabled={!cardToken.trim() || checkingCard}
                                    className="w-full py-4 bg-indigo-600 text-white rounded-2xl font-black uppercase text-[10px] tracking-widest hover:bg-indigo-700 transition-all shadow-lg active:scale-95 disabled:opacity-50"
                                >
                                    {checkingCard ? <i className="fa-solid fa-circle-notch fa-spin"></i> : "KIỂM TRA THẺ BÀI"}
                                </button>
                                <button onClick={() => setShowCardImport(false)} className="w-full py-3 text-slate-400 font-bold text-[10px] uppercase hover:text-slate-600">Huỷ bỏ</button>
                            </div>
                        </div>
                    ) : (
                        // PREVIEW MODE - FIX UI OVERLAP
                        <>
                            {/* SCROLLABLE CONTENT */}
                            <div className="flex-1 overflow-y-auto relative bg-slate-900 custom-scrollbar">
                                <img src={scannedCard.avatar} className="w-full h-full object-cover min-h-[300px]" />
                                <div className="absolute inset-0 bg-gradient-to-t from-slate-950 via-slate-900/20 to-transparent"></div>
                                
                                <div className="absolute bottom-0 left-0 w-full p-6 text-white z-10">
                                    <h2 className="text-2xl font-black uppercase leading-tight drop-shadow-md">{scannedCard.name}</h2>
                                    <p className="text-xs font-bold opacity-80 uppercase tracking-widest mb-2 text-indigo-300">{scannedCard.role}</p>
                                    <div className="p-3 bg-white/10 backdrop-blur-md rounded-xl border border-white/10 mb-2">
                                        <p className="text-[11px] opacity-90 italic leading-relaxed">"{scannedCard.shortDesc}"</p>
                                    </div>
                                    <div className="flex gap-2">
                                        <span className="text-[9px] font-bold bg-indigo-600/80 px-2 py-1 rounded">LV.1</span>
                                        <span className="text-[9px] font-bold bg-black/40 px-2 py-1 rounded">Auro Card</span>
                                    </div>
                                </div>
                                
                                {/* SUMMON VISUAL EFFECTS OVERLAY */}
                                {isSummoning && (
                                    <div className="absolute inset-0 z-30 flex items-center justify-center bg-black/40 backdrop-blur-[2px] animate-in fade-in duration-500">
                                        <div className="summon-circle w-[280px] h-[280px] summon-spin-slow"></div>
                                        <div className="summon-circle w-[200px] h-[200px] summon-spin-fast border-indigo-400 opacity-70"></div>
                                        <div className="summon-rays"></div>
                                        <div className="absolute flex flex-col items-center animate-pulse">
                                            <i className="fa-solid fa-hand-sparkles text-5xl text-white drop-shadow-[0_0_20px_rgba(255,255,255,0.8)] mb-4"></i>
                                            <p className="text-sm font-black text-white uppercase tracking-[0.3em] text-center drop-shadow-lg">Đang triệu hồi...</p>
                                            <p className="text-[10px] text-indigo-200 mt-1">Đồng bộ linh hồn nhân vật</p>
                                        </div>
                                    </div>
                                )}
                            </div>

                            {/* FIXED FOOTER - NO OVERLAP */}
                            <div className="shrink-0 p-4 bg-white z-40 border-t border-slate-100 space-y-3 shadow-[0_-5px_20px_rgba(0,0,0,0.1)]">
                                <div className="flex gap-3">
                                    <button 
                                        onClick={() => { setScannedCard(null); setCardToken(''); }} 
                                        disabled={isSummoning}
                                        className="flex-1 py-4 bg-slate-100 text-slate-500 rounded-xl font-bold text-[10px] uppercase hover:bg-slate-200 disabled:opacity-50"
                                    >
                                        Huỷ
                                    </button>
                                    <button 
                                        onClick={handleTriggerSummon} 
                                        disabled={isSummoning}
                                        className="flex-[2] py-4 bg-gradient-to-r from-indigo-600 to-purple-600 text-white rounded-xl font-black text-[10px] uppercase shadow-lg hover:shadow-xl hover:scale-[1.02] transition-all disabled:opacity-80 disabled:scale-100 flex items-center justify-center gap-2"
                                    >
                                        {isSummoning ? <i className="fa-solid fa-spinner fa-spin"></i> : <i className="fa-solid fa-bolt"></i>}
                                        TRIỆU HỒI NHÂN VẬT
                                    </button>
                                </div>
                            </div>
                        </>
                    )}
                </div>
            </div>
        )}
      </div>
    </div>
  );
}
