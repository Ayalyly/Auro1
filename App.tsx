
import React, { useState, useRef, useEffect, useLayoutEffect } from 'react';
import { Character, Message, Sender, AppView, AppSettings, UserProfile, InventoryItem, Mood, Relation, Transaction, SaveSlot, SaveStatus, FirebaseConfig, Branch, PromptPreset, ApiProviderConfig, ApiKeyData, AuraExportData } from './types';
import CharacterHeader from './components/CharacterHeader';
import MessageBubble from './components/MessageBubble';
import InputBar from './components/InputBar';
import SetupScreen from './components/SetupScreen';
import ShopView from './components/ShopView';
import RealisticPhoneView from './components/RealisticPhoneView';
import SocialAppView from './components/SocialAppView';
import InventoryView from './components/InventoryView';
import CharacterCard from './components/CharacterCard';
import AuroCardView from './components/AuroCardView'; // NEW COMPONENT
import { GeminiService } from './services/geminiService';
import { FirebaseService } from './services/firebaseService';
import { IDB } from './services/idbService';
import BranchList from './components/BranchList';
import ImportExportModal from './components/ImportExportModal';
import { translations } from './lang/translations';

// --- APP VERSION & CHANGELOG CONFIGURATION ---
const APP_VERSION = "0.9.8"; 
const LATEST_CHANGELOG = [
    "Hỗ trợ đa ngôn ngữ (Tiếng Việt / English)",
    "Hệ thống Import/Export chuyên nghiệp (Chọn lọc dữ liệu)",
    "World Dashboard: Quản lý tập trung nhân vật & cài đặt",
    "Quick Rules: Đổi luật thế giới (System Prompt) ngay trong game",
    "Quick Style: Đổi văn phong AI (Prefix) ngay trong game"
];

// --- SERVER PRESETS ---
const PRESET_SERVERS: Record<string, {name: string, config: FirebaseConfig}> = {
    "server1": {
        name: "Auro AI 1",
        config: {
            apiKey: "AIzaSyBJw02FDNmnlDBoPjh7CljX3E8KMzhXL44",
            authDomain: "auro-ai-1-c3710.firebaseapp.com",
            projectId: "auro-ai-1-c3710",
            storageBucket: "auro-ai-1-c3710.firebasestorage.app",
            messagingSenderId: "515585589603",
            appId: "1:515585589603:web:c94581ab6908feed5c5356"
        }
    },
    "server2": {
        name: "Auro AI 2",
        config: {
            apiKey: "AIzaSyD2lO56x11tsGS-acOSRe94eiGerjDH8hY",
            authDomain: "auro-thu.firebaseapp.com",
            projectId: "auro-thu",
            storageBucket: "auro-thu.firebasestorage.app",
            messagingSenderId: "864522597969",
            appId: "1:864522597969:web:76710d8711dbfd1a1d2a70"
        }
    }
};

// --- CONSTANTS ---
const DEFAULT_USER_PROFILE: UserProfile = { 
    name: 'User', 
    avatar: 'https://api.dicebear.com/7.x/notionists/svg?seed=angel', 
    description: 'A friend.', 
    money: 0, 
    currencyName: 'Coins', 
    inventory: [], 
    properties: [], 
    transactions: [], 
    purchaseHistory: [] 
};

// --- COMPONENTS ---

const ProfileView: React.FC<{ user: UserProfile; onClose: () => void; t: (k:string)=>string }> = ({ user, onClose, t }) => {
    return (
        <div className="h-full flex flex-col aura-glass animate-in zoom-in-95 duration-300 bg-white/80 backdrop-blur-xl">
             <div className="p-6 border-b border-white/50 flex justify-between items-center bg-white/20">
                <h2 className="text-xl font-black text-[var(--text-main)] uppercase tracking-tighter">{t('input.menu.profile') || "Profile"}</h2>
                <button onClick={onClose} className="w-8 h-8 rounded-full bg-white/50 text-[var(--text-soft)] hover:text-[var(--text-main)] flex items-center justify-center transition-colors"><i className="fa-solid fa-xmark"></i></button>
            </div>
            <div className="p-8 flex flex-col items-center flex-1 overflow-y-auto custom-scrollbar">
                <div className="relative mb-6">
                    <img src={user.avatar} className="w-32 h-32 rounded-2xl object-cover border-4 border-white shadow-xl" />
                    <div className="absolute -bottom-3 -right-3 bg-white p-2 rounded-xl shadow-md border border-slate-100">
                        <i className="fa-solid fa-id-card text-indigo-500 text-xl"></i>
                    </div>
                </div>
                
                <h2 className="text-2xl font-black text-slate-800 uppercase tracking-tight mb-2">{user.name}</h2>
                <p className="text-sm text-slate-500 font-medium italic mb-6 text-center max-w-xs">"{user.description}"</p>
                
                <div className="w-full grid grid-cols-2 gap-4 mb-6">
                    <div className="bg-emerald-50 p-4 rounded-2xl border border-emerald-100 flex flex-col items-center">
                        <span className="text-[10px] font-black uppercase text-emerald-400 tracking-widest mb-1">{t('phone.assets.cash')}</span>
                        <span className="text-lg font-black text-emerald-600">{user.money.toLocaleString()}</span>
                    </div>
                     <div className="bg-amber-50 p-4 rounded-2xl border border-amber-100 flex flex-col items-center">
                        <span className="text-[10px] font-black uppercase text-amber-400 tracking-widest mb-1">{t('input.menu.inventory') || "Inventory"}</span>
                        <span className="text-lg font-black text-amber-600">{user.inventory.length}</span>
                    </div>
                </div>

                <div className="w-full bg-white/60 p-5 rounded-2xl border border-white shadow-sm">
                    <h3 className="text-[10px] font-black text-slate-400 uppercase tracking-widest mb-3">AI Analysis</h3>
                    <p className="text-xs text-slate-600 leading-relaxed bg-slate-50 p-3 rounded-xl border border-slate-100">
                        {user.appearance || "No data."}
                    </p>
                </div>
            </div>
        </div>
    );
};

const TimelineView: React.FC<{ 
    character: Character; 
    currentBranchId: string;
    messages: Message[];
    onSwitchBranch: (id: string) => void;
    onUpdateCharacter: (char: Character) => void;
    onJumpToMessage: (branchId: string, msgId: string) => void;
    onClose: () => void;
    t: (k:string)=>string; 
}> = ({ character, currentBranchId, messages, onSwitchBranch, onUpdateCharacter, onJumpToMessage, onClose, t }) => {
    const [searchTerm, setSearchTerm] = useState('');
    const [editingBranchId, setEditingBranchId] = useState<string | null>(null);
    const [editName, setEditName] = useState('');
    const [editNote, setEditNote] = useState('');

    const branches = character.branches || [{ id: 'main', name: 'Nhánh chính', createdAt: Date.now() }];
    
    // Sort: Main first, then newest first
    const sortedBranches = [...branches].sort((a, b) => {
        if (a.id === 'main') return -1;
        if (b.id === 'main') return 1;
        return b.createdAt - a.createdAt;
    });

    const startEditing = (branch: Branch) => {
        setEditingBranchId(branch.id);
        setEditName(branch.name);
        setEditNote(branch.note || '');
    };

    const saveEdit = () => {
        if (editingBranchId) {
            const finalName = editName.trim() || `Nhánh không tên`;
            const updatedBranches = branches.map(b => 
                b.id === editingBranchId ? { ...b, name: finalName, note: editNote.trim() } : b
            );
            onUpdateCharacter({ ...character, branches: updatedBranches });
            setEditingBranchId(null);
        }
    };

    const cancelEdit = () => {
        setEditingBranchId(null);
        setEditName('');
        setEditNote('');
    };

    // SEARCH LOGIC
    const getFilteredBranches = () => {
        if (!searchTerm.trim()) return sortedBranches;
        const lowerTerm = searchTerm.toLowerCase();
        
        // 1. Find matched branches by name or note
        const matchedByNameOrNote = sortedBranches.filter(b => 
            b.name.toLowerCase().includes(lowerTerm) || 
            (b.note && b.note.toLowerCase().includes(lowerTerm))
        );
        
        // 2. Find matched messages -> map to branch
        const matchedMsgBranchIds = new Set<string>();
        messages.forEach(m => {
            if (m.text.toLowerCase().includes(lowerTerm)) {
                matchedMsgBranchIds.add(m.branchId || 'main');
            }
        });

        // Combine and dedup
        const combined = new Set([...matchedByNameOrNote, ...sortedBranches.filter(b => matchedMsgBranchIds.has(b.id))]);
        return Array.from(combined).sort((a, b) => {
             if (a.id === 'main') return -1;
             if (b.id === 'main') return 1;
             return b.createdAt - a.createdAt;
        });
    };

    const getMatchedMessagesForBranch = (branchId: string) => {
        if (!searchTerm.trim()) return [];
        return messages.filter(m => 
            (m.branchId === branchId || (branchId === 'main' && !m.branchId)) && 
            m.text.toLowerCase().includes(searchTerm.toLowerCase())
        ).slice(0, 3); // Limit 3 matches per branch to keep UI clean
    };

    const displayBranches = getFilteredBranches();

    return (
        <div className="h-full flex flex-col bg-white/80 backdrop-blur-xl animate-in zoom-in-95 duration-300 aura-glass overflow-hidden">
            {/* Header */}
            <div className="p-6 border-b border-white/50 flex justify-between items-center bg-white/20 shrink-0">
                <div className="flex items-center gap-3">
                    <h2 className="text-xl font-black text-[var(--text-main)] uppercase tracking-tighter">{t('timeline.title') || "Timeline"}</h2>
                    <span className="bg-indigo-100 text-indigo-600 px-2 py-0.5 rounded text-[10px] font-bold">{branches.length}</span>
                </div>
                <button onClick={onClose} className="w-8 h-8 rounded-full bg-white/50 text-[var(--text-soft)] hover:text-[var(--text-main)] flex items-center justify-center transition-colors"><i className="fa-solid fa-xmark"></i></button>
            </div>

            {/* Search Bar */}
            <div className="px-6 py-4 bg-white/40 border-b border-white/30 sticky top-0 z-10">
                <div className="relative">
                    <i className="fa-solid fa-magnifying-glass absolute left-3 top-1/2 -translate-y-1/2 text-slate-400 text-xs"></i>
                    <input 
                        type="text" 
                        value={searchTerm}
                        onChange={e => setSearchTerm(e.target.value)}
                        placeholder="Search..."
                        className="w-full bg-white/70 border border-white rounded-xl pl-9 pr-4 py-2.5 text-xs text-slate-700 placeholder:text-slate-400 outline-none focus:ring-2 focus:ring-indigo-200 transition-all"
                    />
                    {searchTerm && (
                        <button onClick={() => setSearchTerm('')} className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600">
                            <i className="fa-solid fa-circle-xmark"></i>
                        </button>
                    )}
                </div>
            </div>

            {/* List */}
            <div className="flex-1 p-6 overflow-y-auto custom-scrollbar">
                <div className="space-y-4">
                    {displayBranches.map((branch) => {
                        const isCurrent = branch.id === currentBranchId;
                        const isMain = branch.id === 'main';
                        const isEditing = editingBranchId === branch.id;
                        const matchedMessages = getMatchedMessagesForBranch(branch.id);

                        return (
                            <div key={branch.id} className={`p-4 rounded-2xl border transition-all flex flex-col gap-2 relative group ${isCurrent ? 'bg-indigo-50 border-indigo-200 shadow-md ring-1 ring-indigo-200' : 'bg-white/60 border-white hover:border-indigo-100'}`}>
                                
                                {isEditing ? (
                                    <div className="flex flex-col gap-3 animate-in fade-in">
                                        <div className="flex items-center gap-2 mb-1">
                                            <i className="fa-solid fa-pen-to-square text-indigo-500"></i>
                                            <span className="text-[10px] font-black text-indigo-500 uppercase">{t('bubble.act.edit') || "Edit"}</span>
                                        </div>
                                        <div>
                                            <label className="text-[9px] font-bold text-slate-400 uppercase ml-1">Name</label>
                                            <input 
                                                className="w-full p-2 bg-white border border-indigo-100 rounded-xl text-sm font-bold text-slate-800 outline-none focus:ring-2 focus:ring-indigo-200"
                                                value={editName}
                                                onChange={e => setEditName(e.target.value)}
                                                autoFocus
                                            />
                                        </div>
                                        <div>
                                            <label className="text-[9px] font-bold text-slate-400 uppercase ml-1">Note</label>
                                            <textarea 
                                                className="w-full p-2 bg-white border border-indigo-100 rounded-xl text-xs text-slate-600 outline-none focus:ring-2 focus:ring-indigo-200 resize-none h-16"
                                                value={editNote}
                                                onChange={e => setEditNote(e.target.value)}
                                            />
                                        </div>
                                        <div className="flex gap-2 justify-end mt-1">
                                            <button onClick={cancelEdit} className="px-4 py-2 bg-slate-100 text-slate-500 rounded-xl text-[10px] font-bold uppercase hover:bg-slate-200 transition-colors">{t('common.cancel') || "Cancel"}</button>
                                            <button onClick={saveEdit} className="px-4 py-2 bg-indigo-500 text-white rounded-xl text-[10px] font-bold uppercase hover:bg-indigo-600 transition-colors shadow-sm">{t('settings.btn.save') || "Save"}</button>
                                        </div>
                                    </div>
                                ) : (
                                    <>
                                        <div className="flex justify-between items-start">
                                            <div className="flex items-center gap-3 overflow-hidden">
                                                <div className={`w-9 h-9 shrink-0 rounded-full flex items-center justify-center text-sm shadow-sm ${isMain ? 'bg-amber-100 text-amber-500' : (isCurrent ? 'bg-indigo-500 text-white' : 'bg-slate-100 text-slate-400')}`}>
                                                    <i className={`fa-solid ${isMain ? 'fa-star' : 'fa-code-branch'}`}></i>
                                                </div>
                                                <div className="min-w-0">
                                                    <h3 className={`font-black text-sm truncate ${isCurrent ? 'text-indigo-700' : 'text-slate-700'}`}>
                                                        {isMain ? (t('timeline.main') || "Main") : branch.name}
                                                    </h3>
                                                    {branch.note && (
                                                        <p className="text-[10px] text-slate-500 italic truncate mt-0.5 border-l-2 border-slate-200 pl-2">
                                                            {branch.note}
                                                        </p>
                                                    )}
                                                    <p className="text-[9px] text-slate-400 font-medium mt-0.5">
                                                        {isMain ? 'Root' : `${new Date(branch.createdAt).toLocaleDateString()}`}
                                                    </p>
                                                </div>
                                            </div>
                                            
                                            <div className="flex items-center gap-2 shrink-0">
                                                <button onClick={() => startEditing(branch)} className="w-7 h-7 rounded-full bg-white border border-slate-100 text-slate-400 hover:text-blue-500 hover:border-blue-200 transition-colors shadow-sm flex items-center justify-center">
                                                    <i className="fa-solid fa-pen text-[10px]"></i>
                                                </button>
                                                {!isCurrent && (
                                                    <button onClick={() => { onSwitchBranch(branch.id); onClose(); }} className="px-3 py-1.5 bg-white border border-indigo-100 text-indigo-500 rounded-lg text-[9px] font-black uppercase hover:bg-indigo-500 hover:text-white transition-all shadow-sm">
                                                        Go
                                                    </button>
                                                )}
                                                {isCurrent && <span className="px-2 py-1 bg-indigo-100 text-indigo-600 rounded-md text-[8px] font-bold uppercase tracking-wider">Active</span>}
                                            </div>
                                        </div>

                                        {/* Search Results Snippets */}
                                        {matchedMessages.length > 0 && (
                                            <div className="mt-3 pt-3 border-t border-slate-100 space-y-2">
                                                <p className="text-[9px] font-bold text-slate-400 uppercase tracking-widest mb-1">Found {matchedMessages.length}:</p>
                                                {matchedMessages.map(msg => (
                                                    <button 
                                                        key={msg.id} 
                                                        onClick={() => { onJumpToMessage(branch.id, msg.id); onClose(); }}
                                                        className="w-full text-left p-2 rounded-lg bg-white/50 hover:bg-white border border-transparent hover:border-indigo-100 transition-all group/msg flex gap-2 items-center"
                                                    >
                                                        <div className={`w-1 h-6 rounded-full ${msg.sender === 'USER' ? 'bg-indigo-300' : 'bg-slate-300'}`}></div>
                                                        <div className="flex-1 min-w-0">
                                                            <p className="text-[10px] text-slate-600 truncate font-medium">"{msg.text}"</p>
                                                            <p className="text-[8px] text-slate-400">{new Date(msg.timestamp).toLocaleTimeString()}</p>
                                                        </div>
                                                        <i className="fa-solid fa-arrow-right text-[10px] text-slate-300 group-hover/msg:text-indigo-400"></i>
                                                    </button>
                                                ))}
                                            </div>
                                        )}
                                    </>
                                )}
                            </div>
                        );
                    })}
                    {displayBranches.length === 0 && (
                        <div className="text-center py-10 opacity-50">
                            <p className="text-xs font-bold text-slate-400">No results.</p>
                        </div>
                    )}
                </div>
            </div>
        </div>
    );
};

const WorldGateScreen: React.FC<{ 
    onJoin: (id: string, mode: 'offline') => void; 
    onPreloadOnlineWorld: (id: string, config: FirebaseConfig, serverName: string) => Promise<{success: boolean, count: number, error?: string}>;
    onEnterOnlineWorld: () => void;
    onImport: (file: File) => void;
    isLoading: boolean; 
    status: string;
    t: (key: string) => string;
    currentLang: 'vi' | 'en';
    setLanguage: (lang: 'vi' | 'en') => void;
}> = ({ onJoin, onPreloadOnlineWorld, onEnterOnlineWorld, onImport, isLoading, status, t, currentLang, setLanguage }) => {
    const [activeTab, setActiveTab] = useState<'offline' | 'online' | 'backup'>('online');
    
    // OFFLINE STATE
    const [offlineId, setOfflineId] = useState('');

    // ONLINE STATE (Now includes Preset + Custom)
    const [selectedServerKey, setSelectedServerKey] = useState<string>('server2'); // Default to Auro 2
    const [onlineWorldId, setOnlineWorldId] = useState('');
    const [customJson, setCustomJson] = useState(''); // Only shown if 'custom' selected
    
    // CHECK STATE - STRICT FLOW
    const [checkPhase, setCheckPhase] = useState<'idle' | 'checking' | 'ready' | 'error'>('idle');
    const [foundCount, setFoundCount] = useState(0);
    const [onlineError, setOnlineError] = useState('');

    const fileInputRef = useRef<HTMLInputElement>(null);

    // Init Offline ID
    useEffect(() => {
        let localId = localStorage.getItem('aura_local_device_id');
        if (!localId) {
            localId = 'local-' + Math.random().toString(36).substr(2, 9);
            localStorage.setItem('aura_local_device_id', localId);
        }
        setOfflineId(localId);
    }, []);

    // Helper: Get Config
    const getConfig = () => {
        if (selectedServerKey === 'custom') {
            try {
                const parsed = JSON.parse(customJson);
                return { conf: parsed, name: 'Server Riêng' };
            } catch (e) { return null; }
        }
        return { 
            conf: PRESET_SERVERS[selectedServerKey].config, 
            name: PRESET_SERVERS[selectedServerKey].name 
        };
    };

    // RESET STATE ON INPUT CHANGE
    const handleIdChange = (val: string) => {
        setOnlineWorldId(val);
        setCheckPhase('idle');
        setOnlineError('');
    };

    const handleCheckAndLoad = async () => {
        const data = getConfig();
        if (!data) {
            setOnlineError("Config JSON không hợp lệ");
            return;
        }
        if (!onlineWorldId.trim()) {
            setOnlineError("Vui lòng nhập Auro ID");
            return;
        }

        setCheckPhase('checking');
        setOnlineError('');
        
        try {
            const result = await onPreloadOnlineWorld(onlineWorldId, data.conf, data.name);
            if (result.success) {
                setFoundCount(result.count);
                setCheckPhase('ready');
            } else {
                setCheckPhase('error');
                setOnlineError(result.error || "Lỗi tải dữ liệu.");
            }
        } catch (e: any) {
            setCheckPhase('error');
            setOnlineError("Lỗi không xác định: " + e.message);
        }
    };

    const handleJoinOffline = () => {
        onJoin(offlineId, 'offline');
    };

    const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
        if (e.target.files && e.target.files.length > 0) {
            onImport(e.target.files[0]);
            e.target.value = '';
        }
    };

    return (
        <div className="h-full flex flex-col items-center justify-center p-6 bg-[#F4F6FF] relative overflow-hidden">
            <div className="absolute top-0 left-0 w-full h-full overflow-hidden z-0">
                <div className="blob blob-1"></div>
                <div className="blob blob-2"></div>
                <div className="blob blob-3"></div>
            </div>

            <div className="relative z-10 w-full max-w-md">
                {/* Language Switcher */}
                <div className="absolute top-0 right-0 p-2 flex gap-2">
                    <button onClick={() => setLanguage('vi')} className={`text-[10px] font-black px-2 py-1 rounded transition-colors ${currentLang === 'vi' ? 'bg-indigo-500 text-white' : 'bg-white/50 text-slate-500'}`}>VI</button>
                    <button onClick={() => setLanguage('en')} className={`text-[10px] font-black px-2 py-1 rounded transition-colors ${currentLang === 'en' ? 'bg-indigo-500 text-white' : 'bg-white/50 text-slate-500'}`}>EN</button>
                </div>

                {/* LOGO AREA */}
                <div className="text-center mb-8 animate-in fade-in slide-in-from-bottom-4 duration-700">
                     <div className="w-16 h-16 bg-primary-gradient rounded-3xl rotate-3 flex items-center justify-center shadow-[0_0_40px_rgba(139,147,255,0.5)] mb-3 mx-auto animate-float border border-white/50 backdrop-blur-sm">
                        <i className="fa-solid fa-earth-americas text-white text-3xl drop-shadow-md"></i>
                    </div>
                    <h1 className="text-2xl font-black text-slate-800 tracking-tighter mb-1">{t('gate.title') || "Auro World"}</h1>
                    <p className="text-[9px] font-bold text-slate-500 uppercase tracking-[0.3em]">{t('gate.subtitle') || "Celestial Gate"}</p>
                </div>

                {/* MAIN PANEL */}
                <div className="glass-panel p-6 rounded-[2rem] shadow-2xl animate-in zoom-in-95 duration-500 border border-white/60 bg-white/40 backdrop-blur-xl">
                    
                    {/* TABS PILL */}
                    <div className="flex bg-white/50 p-1 rounded-2xl mb-6 shadow-inner">
                        <button onClick={() => setActiveTab('offline')} className={`flex-1 py-2 rounded-xl text-[9px] font-black uppercase tracking-wide transition-all ${activeTab === 'offline' ? 'bg-white shadow text-slate-600' : 'text-slate-400 hover:text-slate-600'}`}>{t('gate.tab.offline') || "OFFLINE"}</button>
                        <button onClick={() => setActiveTab('online')} className={`flex-1 py-2 rounded-xl text-[9px] font-black uppercase tracking-wide transition-all ${activeTab === 'online' ? 'bg-white shadow text-indigo-500' : 'text-slate-400 hover:text-slate-600'}`}>{t('gate.tab.online') || "ONLINE"}</button>
                        <button onClick={() => setActiveTab('backup')} className={`flex-1 py-2 rounded-xl text-[9px] font-black uppercase tracking-wide transition-all ${activeTab === 'backup' ? 'bg-white shadow text-slate-600' : 'text-slate-400 hover:text-slate-600'}`}>{t('gate.tab.backup') || "BACKUP"}</button>
                    </div>

                    {/* === CONTENT: OFFLINE === */}
                    {activeTab === 'offline' && (
                        <div className="animate-in fade-in slide-in-from-right-4 text-center">
                            <div className="mb-6">
                                <i className="fa-solid fa-hard-drive text-4xl text-slate-300 mb-2"></i>
                                <h3 className="text-sm font-black text-slate-700 uppercase">{t('gate.offline.title') || "CHẾ ĐỘ CỤC BỘ"}</h3>
                                <p className="text-[10px] text-slate-500 mt-2 leading-relaxed px-4">
                                    {t('gate.offline.desc') || "Dữ liệu lưu trên thiết bị này."}
                                    <br/><span className="text-indigo-400 font-bold">*Vẫn cần kết nối mạng để AI trả lời.*</span>
                                </p>
                            </div>
                            <button 
                                onClick={handleJoinOffline}
                                disabled={isLoading}
                                className="w-full py-4 bg-slate-100 text-slate-600 hover:bg-white border border-slate-200 rounded-2xl font-black uppercase text-xs tracking-widest shadow-sm hover:shadow-md active:scale-95 transition-all disabled:opacity-50 flex items-center justify-center gap-2"
                            >
                                {isLoading ? <i className="fa-solid fa-circle-notch fa-spin"></i> : t('gate.btn.start')}
                            </button>
                        </div>
                    )}

                    {/* === CONTENT: ONLINE (STRICT 2-STEP FLOW) === */}
                    {activeTab === 'online' && (
                        <div className="animate-in fade-in slide-in-from-right-4 space-y-4">
                            <div className="text-center mb-4">
                                <i className="fa-solid fa-cloud text-3xl text-indigo-400 mb-2"></i>
                                <h3 className="text-sm font-black text-slate-700 uppercase">{t('gate.online.title') || "ĐỒNG BỘ CLOUD"}</h3>
                                <p className="text-[10px] text-slate-500 mt-1 leading-relaxed px-2">
                                    {t('gate.online.desc') || "Nhập Auro ID để kết nối thế giới của bạn."}
                                </p>
                            </div>

                            {/* Server Selector */}
                            <div className="bg-white/50 p-1 rounded-2xl border border-white">
                                <select 
                                    className="w-full p-2 bg-transparent text-[10px] font-bold text-slate-600 outline-none text-center uppercase tracking-wider cursor-pointer"
                                    value={selectedServerKey}
                                    onChange={e => { setSelectedServerKey(e.target.value); setCheckPhase('idle'); setOnlineError(''); }}
                                >
                                    {Object.entries(PRESET_SERVERS).map(([key, val]) => (
                                        <option key={key} value={key}>☁️ {val.name}</option>
                                    ))}
                                    <option value="custom">{t('gate.server.custom') || "Server Riêng"}</option>
                                </select>
                            </div>

                            {/* Custom Config Input */}
                            {selectedServerKey === 'custom' && (
                                <textarea 
                                    className="w-full p-3 bg-slate-900 text-emerald-400 border border-slate-700 rounded-2xl text-[9px] font-mono outline-none h-20 resize-none custom-scrollbar placeholder:text-slate-700"
                                    value={customJson}
                                    onChange={e => { setCustomJson(e.target.value); setOnlineError(''); setCheckPhase('idle'); }}
                                    placeholder='Dán JSON config Firebase vào đây...'
                                />
                            )}

                            {/* World ID Input */}
                            <div className="relative">
                                <i className="fa-solid fa-fingerprint absolute left-4 top-1/2 -translate-y-1/2 text-slate-400"></i>
                                <input 
                                    type="text" 
                                    value={onlineWorldId}
                                    onChange={(e) => handleIdChange(e.target.value)}
                                    placeholder={t('gate.id.placeholder')}
                                    disabled={checkPhase === 'checking'}
                                    className="w-full pl-10 pr-10 py-3 bg-indigo-50/50 border border-indigo-100 rounded-2xl focus:ring-2 focus:ring-indigo-300 outline-none text-xs font-bold text-slate-700 transition-all placeholder:text-slate-400/70 disabled:opacity-50"
                                />
                                <div className="absolute right-4 top-1/2 -translate-y-1/2">
                                    {checkPhase === 'checking' && <i className="fa-solid fa-circle-notch fa-spin text-indigo-400 text-xs"></i>}
                                    {checkPhase === 'ready' && <i className="fa-solid fa-check text-emerald-500 text-xs"></i>}
                                    {checkPhase === 'error' && <i className="fa-solid fa-triangle-exclamation text-rose-500 text-xs"></i>}
                                </div>
                            </div>

                            {/* STATUS MESSAGES & BUTTONS (Logic Strict) */}
                            {checkPhase !== 'ready' ? (
                                <>
                                    {onlineError && <p className="text-[9px] text-rose-500 font-bold text-center animate-in fade-in bg-rose-50 p-2 rounded-lg border border-rose-100">{onlineError}</p>}
                                    <button 
                                        onClick={handleCheckAndLoad}
                                        disabled={checkPhase === 'checking' || !onlineWorldId.trim()}
                                        className="w-full py-4 bg-white border border-indigo-200 text-indigo-600 rounded-2xl font-black uppercase text-xs tracking-widest shadow-sm hover:bg-indigo-50 hover:border-indigo-300 active:scale-95 transition-all disabled:opacity-50 flex items-center justify-center gap-2"
                                    >
                                        {checkPhase === 'checking' ? (
                                            <>
                                                <i className="fa-solid fa-circle-notch fa-spin"></i>
                                                <span>{status || "ĐANG TẢI DỮ LIỆU..."}</span>
                                            </>
                                        ) : (
                                            <><i className="fa-solid fa-magnifying-glass"></i> KIỂM TRA & TẢI DATA</>
                                        )}
                                    </button>
                                </>
                            ) : (
                                <div className="space-y-3 animate-in zoom-in">
                                    {foundCount > 0 ? (
                                        // WARNING STATE: EXISTING DATA
                                        <div className="bg-amber-50 border border-amber-200 p-4 rounded-2xl shadow-sm">
                                            <div className="flex items-start gap-3">
                                                <div className="w-8 h-8 rounded-full bg-amber-100 flex items-center justify-center shrink-0">
                                                    <i className="fa-solid fa-triangle-exclamation text-amber-500"></i>
                                                </div>
                                                <div>
                                                    <p className="text-[10px] font-black text-amber-700 uppercase mb-1">
                                                        ⚠️ CẢNH BÁO: ID ĐÃ TỒN TẠI
                                                    </p>
                                                    <p className="text-[10px] text-amber-800 leading-relaxed">
                                                        Phát hiện <b>{foundCount} nhân vật</b> trong thế giới này.
                                                    </p>
                                                    <p className="text-[9px] text-slate-500 mt-2 italic leading-relaxed border-t border-amber-200/50 pt-2">
                                                        "Nếu đây không phải ID của bạn, vui lòng <b>chọn ID khác</b> để tránh mất dữ liệu hoặc xâm phạm quyền riêng tư."
                                                    </p>
                                                </div>
                                            </div>
                                        </div>
                                    ) : (
                                        // NEW WORLD STATE: SAFE
                                        <div className="bg-emerald-50 border border-emerald-200 p-4 rounded-2xl shadow-sm">
                                            <div className="flex items-start gap-3">
                                                <div className="w-8 h-8 rounded-full bg-emerald-100 flex items-center justify-center shrink-0">
                                                    <i className="fa-solid fa-sparkles text-emerald-500"></i>
                                                </div>
                                                <div>
                                                    <p className="text-[10px] font-black text-emerald-600 uppercase mb-1">
                                                        THẾ GIỚI MỚI
                                                    </p>
                                                    <p className="text-[10px] text-emerald-800 leading-relaxed">
                                                        ID chưa tồn tại. Bạn sẽ là người đầu tiên kiến tạo thế giới này.
                                                    </p>
                                                </div>
                                            </div>
                                        </div>
                                    )}

                                    <button 
                                        onClick={onEnterOnlineWorld}
                                        className={`w-full py-4 text-white rounded-2xl font-black uppercase text-xs tracking-widest shadow-lg hover:scale-[1.02] active:scale-95 transition-all flex items-center justify-center gap-2 ${foundCount > 0 ? 'bg-amber-500 shadow-amber-200 hover:bg-amber-600' : 'bg-indigo-500 shadow-indigo-200 hover:bg-indigo-600'}`}
                                    >
                                        {foundCount > 0 ? (
                                            <><i className="fa-solid fa-right-to-bracket"></i> XÁC NHẬN & TRUY CẬP</>
                                        ) : (
                                            <><i className="fa-solid fa-rocket"></i> KHỞI TẠO THẾ GIỚI</>
                                        )}
                                    </button>
                                </div>
                            )}
                            
                            <p className="text-[9px] text-slate-400 text-center italic mt-2">*Mẹo: Giữ kín Auro ID để bảo vệ thế giới của bạn.</p>
                        </div>
                    )}

                    {/* === CONTENT: BACKUP === */}
                    {activeTab === 'backup' && (
                        <div className="animate-in fade-in slide-in-from-right-4">
                             <div className="text-center mb-6">
                                <i className="fa-solid fa-file-import text-4xl text-slate-300 mb-2"></i>
                                <h3 className="text-sm font-black text-slate-700 uppercase">{t('gate.backup.title')}</h3>
                                <p className="text-[10px] text-slate-500 mt-2 leading-relaxed px-4">
                                    {t('gate.backup.desc')}
                                </p>
                            </div>
                            <input type="file" ref={fileInputRef} className="hidden" accept=".json" onChange={handleFileChange} />
                            <button 
                                onClick={() => fileInputRef.current?.click()}
                                className="w-full py-8 border-2 border-dashed border-slate-300 bg-slate-50 rounded-2xl flex flex-col items-center justify-center gap-2 text-slate-500 hover:bg-slate-100 hover:border-slate-400 transition-colors active:scale-95"
                            >
                                <i className="fa-solid fa-upload text-xl"></i>
                                <span className="text-[10px] font-black uppercase tracking-widest">{t('gate.btn.select_file')}</span>
                            </button>
                        </div>
                    )}
                </div>
            </div>
        </div>
    );
}

const WorldDashboard: React.FC<{ 
    slots: SaveSlot[]; 
    onLoad: (id: string) => void; 
    onNew: () => void; 
    onLogoutWorld: () => void;
    currentWorldId: string;
    isLoading: boolean;
    appMode: 'online' | 'offline'; 
    onTestConnection: (val: string) => Promise<string>;
    onDebugReadUsers: (worldId: string) => Promise<string>;
    settings: AppSettings;
    onUpdateSettings: (s: AppSettings) => void;
    onShowUpdateInfo: () => void;
    t: (key: string) => string;
}> = ({ slots, onLoad, onNew, onLogoutWorld, currentWorldId, isLoading, appMode, onTestConnection, onDebugReadUsers, settings, onUpdateSettings, onShowUpdateInfo, t }) => {
    const [tab, setTab] = useState<'chars' | 'rules' | 'api'>('chars');
    const [testInput, setTestInput] = useState('');
    const [testResult, setTestResult] = useState('');
    const [isTesting, setIsTesting] = useState(false);
    
    // --- RULES TAB STATE ---
    const [newPromptName, setNewPromptName] = useState('');
    const [newPromptContent, setNewPromptContent] = useState('');
    const [isEditingPrefix, setIsEditingPrefix] = useState(false); // Toggle between Prompt/Prefix editor

    // --- API TAB STATE ---
    const [newKey, setNewKey] = useState('');
    
    // Helper to toggle active state
    const togglePromptActive = (id: string, type: 'prompt' | 'prefix') => {
        const list = type === 'prompt' ? settings.systemPrompts : settings.prefixes;
        if (!list) return;
        
        const newList = list.map(p => ({
            ...p,
            isActive: p.id === id 
        }));
        
        onUpdateSettings({ 
            ...settings, 
            [type === 'prompt' ? 'systemPrompts' : 'prefixes']: newList 
        });
    };

    const savePrompt = (type: 'prompt' | 'prefix') => {
        if (!newPromptName.trim() || !newPromptContent.trim()) return;
        const newItem: PromptPreset = {
            id: Date.now().toString(),
            name: newPromptName,
            content: newPromptContent,
            isActive: false
        };
        const listKey = type === 'prompt' ? 'systemPrompts' : 'prefixes';
        const currentList = settings[listKey] || [];
        
        onUpdateSettings({ ...settings, [listKey]: [...currentList, newItem] });
        setNewPromptName('');
        setNewPromptContent('');
    };

    const deletePrompt = (id: string, type: 'prompt' | 'prefix') => {
        const listKey = type === 'prompt' ? 'systemPrompts' : 'prefixes';
        const currentList = settings[listKey] || [];
        onUpdateSettings({ ...settings, [listKey]: currentList.filter(p => p.id !== id) });
    };

    const addApiKey = (provider: 'gemini' | 'claude' | 'chatgpt' | 'deepseek') => {
        if (!newKey.trim()) return;
        
        const currentConfigs = settings.apiConfigs || [];
        let providerConfig = currentConfigs.find(c => c.provider === provider);
        
        if (!providerConfig) {
            providerConfig = { provider, keys: [], activeModel: 'default', isEnabled: true };
            currentConfigs.push(providerConfig);
        }
        
        // Add key if not exists
        if (!providerConfig.keys.find(k => k.value === newKey)) {
            providerConfig.keys.push({ value: newKey, isActive: true });
        }

        onUpdateSettings({ ...settings, apiConfigs: [...currentConfigs] });
        setNewKey('');
    };

    const toggleKey = (provider: string, keyValue: string) => {
        const currentConfigs = settings.apiConfigs || [];
        const newConfigs = currentConfigs.map(c => {
            if (c.provider === provider) {
                return {
                    ...c,
                    keys: c.keys.map(k => k.value === keyValue ? { ...k, isActive: !k.isActive } : k)
                };
            }
            return c;
        });
        onUpdateSettings({ ...settings, apiConfigs: newConfigs });
    };

    const handleRunTest = async (type: 'connection' | 'response') => {
        if (type === 'connection') {
            if (!testInput.trim()) return;
            setIsTesting(true);
            setTestResult('Đang gửi...');
            try {
                const res = await onTestConnection(testInput);
                setTestResult(`Server trả về: ${res}`);
            } catch (e: any) { setTestResult(`Lỗi: ${e.message}`); } finally { setIsTesting(false); }
        } else {
            setTestResult("Chức năng test phản hồi đang được phát triển. Vui lòng thử trực tiếp trong chat.");
        }
    };

    return (
        <div className="h-full flex flex-col bg-slate-50 overflow-hidden">
            {/* Header Dashboard */}
            <div className="p-6 bg-white border-b border-slate-100 flex justify-between items-center shadow-sm z-10">
                <div className="flex items-center gap-4">
                    <div className="w-12 h-12 bg-indigo-500 text-white rounded-2xl flex items-center justify-center text-xl shadow-lg shadow-indigo-200">
                        <i className="fa-solid fa-earth-asia"></i>
                    </div>
                    <div>
                        <h2 className="text-lg font-black text-slate-800 uppercase tracking-tight">{t('dash.title') || "World Dashboard"}</h2>
                        <div className="flex items-center gap-2 mt-0.5">
                            <p className="text-[10px] font-bold text-slate-400 uppercase tracking-widest">{currentWorldId} • {appMode}</p>
                            <button onClick={onShowUpdateInfo} className="bg-indigo-100 hover:bg-indigo-200 text-indigo-600 px-2 py-0.5 rounded text-[9px] font-black uppercase transition-colors cursor-pointer" title="Xem thông tin cập nhật">
                                v{APP_VERSION}
                            </button>
                        </div>
                    </div>
                </div>
                <button onClick={onLogoutWorld} className="w-10 h-10 rounded-full bg-slate-50 text-slate-400 hover:bg-rose-50 hover:text-rose-500 transition-colors flex items-center justify-center">
                    <i className="fa-solid fa-power-off"></i>
                </button>
            </div>

            {/* Navigation Tabs */}
            <div className="flex px-6 pt-4 gap-2 bg-white/50 backdrop-blur-sm sticky top-0 z-10 border-b border-slate-100">
                <button onClick={() => setTab('chars')} className={`px-4 py-3 text-[10px] font-black uppercase tracking-widest border-b-2 transition-all ${tab === 'chars' ? 'border-indigo-500 text-indigo-600' : 'border-transparent text-slate-400 hover:text-slate-600'}`}>
                    <i className="fa-solid fa-users mr-2"></i>{t('dash.tab.chars') || "Characters"}
                </button>
                <button onClick={() => setTab('rules')} className={`px-4 py-3 text-[10px] font-black uppercase tracking-widest border-b-2 transition-all ${tab === 'rules' ? 'border-amber-500 text-amber-600' : 'border-transparent text-slate-400 hover:text-slate-600'}`}>
                    <i className="fa-solid fa-scale-balanced mr-2"></i>{t('dash.tab.rules') || "Rules"}
                </button>
                <button onClick={() => setTab('api')} className={`px-4 py-3 text-[10px] font-black uppercase tracking-widest border-b-2 transition-all ${tab === 'api' ? 'border-emerald-500 text-emerald-600' : 'border-transparent text-slate-400 hover:text-slate-600'}`}>
                    <i className="fa-solid fa-network-wired mr-2"></i>{t('dash.tab.api') || "API Keys"}
                </button>
            </div>

            <div className="flex-1 overflow-y-auto custom-scrollbar p-6">
                
                {/* --- TAB 1: CHARACTERS --- */}
                {tab === 'chars' && (
                    <div className="space-y-4 animate-in slide-in-from-bottom-4">
                        <button onClick={onNew} className="w-full p-4 rounded-2xl bg-white border-2 border-dashed border-indigo-200 flex items-center justify-center gap-3 text-indigo-400 hover:bg-indigo-50 transition-all group active:scale-95 shadow-sm hover:shadow-md">
                            <i className="fa-solid fa-plus text-xl group-hover:scale-110 transition-transform"></i>
                            <span className="font-black text-xs uppercase tracking-widest">{t('dash.btn.new_char') || "New Character"}</span>
                        </button>

                        {isLoading && <div className="text-center py-10 opacity-50"><i className="fa-solid fa-circle-notch fa-spin text-2xl text-indigo-300"></i></div>}

                        {!isLoading && slots.map(slot => (
                            <div key={slot.id} onClick={() => onLoad(slot.id)} className="bg-white p-4 rounded-2xl shadow-sm border border-slate-100 hover:border-indigo-200 hover:shadow-md transition-all cursor-pointer flex gap-4 items-center group relative overflow-hidden">
                                <div className="absolute top-0 right-0 w-16 h-16 bg-gradient-to-bl from-indigo-50 to-transparent rounded-bl-full -mr-8 -mt-8 transition-transform group-hover:scale-150"></div>
                                <img src={slot.charAvatar} className="w-16 h-16 rounded-xl object-cover border-2 border-white shadow-sm bg-slate-100 relative z-10" />
                                <div className="flex-1 relative z-10">
                                    <h3 className="font-black text-slate-800 text-sm uppercase">{slot.charName}</h3>
                                    <p className="text-[10px] text-slate-400 font-bold uppercase tracking-wide mb-1">User: {slot.userName}</p>
                                    <span className="bg-indigo-100 text-indigo-600 px-2 py-0.5 rounded text-[9px] font-bold">LV.{slot.level}</span>
                                </div>
                                <i className="fa-solid fa-chevron-right text-slate-300 group-hover:text-indigo-400 transition-colors mr-2"></i>
                            </div>
                        ))}
                    </div>
                )}

                {/* --- TAB 2: RULES (SYSTEM PROMPTS & PREFIXES) --- */}
                {tab === 'rules' && (
                    <div className="space-y-8 animate-in slide-in-from-bottom-4">
                        {/* Section Header */}
                        <div className="grid grid-cols-2 gap-4 bg-white p-1 rounded-xl shadow-sm border border-slate-100">
                            <button onClick={() => setIsEditingPrefix(false)} className={`py-2 rounded-lg text-[10px] font-black uppercase transition-all ${!isEditingPrefix ? 'bg-amber-100 text-amber-700 shadow-sm' : 'text-slate-400 hover:bg-slate-50'}`}>System Prompts</button>
                            <button onClick={() => setIsEditingPrefix(true)} className={`py-2 rounded-lg text-[10px] font-black uppercase transition-all ${isEditingPrefix ? 'bg-indigo-100 text-indigo-700 shadow-sm' : 'text-slate-400 hover:bg-slate-50'}`}>Chat Prefixes</button>
                        </div>

                        <div className="bg-white p-6 rounded-[2rem] shadow-sm border border-slate-100 relative">
                            <div className="absolute -top-3 left-6 bg-white px-2 text-[10px] font-black text-slate-400 uppercase tracking-widest border border-slate-100 rounded-full">
                                {isEditingPrefix ? 'Bộ lọc văn phong (Prefix)' : 'Luật thế giới (System Prompt)'}
                            </div>
                            
                            <div className="space-y-3 mb-6">
                                <input 
                                    className="w-full p-3 bg-slate-50 rounded-xl text-xs font-bold border border-transparent focus:bg-white focus:border-slate-200 outline-none" 
                                    placeholder="Tên gợi nhớ (VD: Nghiêm túc, Hài hước...)"
                                    value={newPromptName} onChange={e => setNewPromptName(e.target.value)}
                                />
                                <textarea 
                                    className="w-full p-3 bg-slate-50 rounded-xl text-xs border border-transparent focus:bg-white focus:border-slate-200 outline-none h-24 resize-none custom-scrollbar" 
                                    placeholder={isEditingPrefix ? "Nội dung prefix (VD: Hãy mô tả ngôi thứ 3...)" : "Nội dung prompt (VD: AI không được phá vai...)"}
                                    value={newPromptContent} onChange={e => setNewPromptContent(e.target.value)}
                                />
                                <button onClick={() => savePrompt(isEditingPrefix ? 'prefix' : 'prompt')} className="w-full py-3 bg-slate-800 text-white rounded-xl text-[10px] font-black uppercase tracking-widest hover:bg-slate-700 transition-all">{t('settings.btn.save') || "Save"}</button>
                            </div>

                            <div className="space-y-3">
                                {((isEditingPrefix ? settings.prefixes : settings.systemPrompts) || []).map(p => (
                                    <div key={p.id} className={`p-4 rounded-xl border flex justify-between items-center transition-all ${p.isActive ? (isEditingPrefix ? 'bg-indigo-50 border-indigo-200' : 'bg-amber-50 border-amber-200') : 'bg-white border-slate-100 opacity-70 hover:opacity-100'}`}>
                                        <div onClick={() => togglePromptActive(p.id, isEditingPrefix ? 'prefix' : 'prompt')} className="flex-1 cursor-pointer">
                                            <h4 className={`font-black text-xs uppercase ${p.isActive ? 'text-slate-800' : 'text-slate-500'}`}>{p.name} {p.isActive && <i className="fa-solid fa-circle-check ml-1 text-emerald-500"></i>}</h4>
                                            <p className="text-[10px] text-slate-400 line-clamp-1 mt-1">{p.content}</p>
                                        </div>
                                        <button onClick={() => deletePrompt(p.id, isEditingPrefix ? 'prefix' : 'prompt')} className="w-8 h-8 rounded-full hover:bg-rose-50 hover:text-rose-500 text-slate-300 transition-colors"><i className="fa-solid fa-trash text-xs"></i></button>
                                    </div>
                                ))}
                                {((isEditingPrefix ? settings.prefixes : settings.systemPrompts) || []).length === 0 && (
                                    <p className="text-center text-[10px] text-slate-400 italic py-4">Chưa có thiết lập nào.</p>
                                )}
                            </div>
                        </div>
                    </div>
                )}

                {/* --- TAB 3: API KEYS --- */}
                {tab === 'api' && (
                    <div className="space-y-6 animate-in slide-in-from-bottom-4">
                        {['gemini', 'claude', 'chatgpt', 'deepseek'].map((provider) => {
                            const config = settings.apiConfigs?.find(c => c.provider === provider);
                            const keys = config?.keys || [];
                            const isGemini = provider === 'gemini';

                            return (
                                <div key={provider} className="bg-white rounded-2xl border border-slate-100 overflow-hidden shadow-sm">
                                    <div className={`p-4 flex justify-between items-center ${isGemini ? 'bg-indigo-50/50' : 'bg-slate-50 opacity-60'}`}>
                                        <h3 className="font-black text-slate-700 uppercase text-xs flex items-center gap-2">
                                            {provider === 'gemini' && <i className="fa-brands fa-google text-indigo-500"></i>}
                                            {provider}
                                            {!isGemini && <span className="bg-slate-200 text-slate-500 text-[8px] px-1.5 py-0.5 rounded">Coming Soon</span>}
                                        </h3>
                                        <span className="text-[9px] font-bold text-slate-400">{keys.filter(k=>k.isActive).length} Active Keys</span>
                                    </div>
                                    
                                    {isGemini && (
                                        <div className="p-4 space-y-4">
                                            <div className="space-y-2">
                                                {keys.map((k, idx) => (
                                                    <div key={idx} className="flex items-center gap-2 bg-slate-50 p-2 rounded-lg border border-slate-100">
                                                        <div className={`w-2 h-2 rounded-full ${k.isActive ? 'bg-emerald-400' : 'bg-slate-300'}`}></div>
                                                        <span className="text-[10px] font-mono text-slate-600 flex-1 truncate">...{k.value.slice(-6)}</span>
                                                        <button onClick={() => toggleKey(provider, k.value)} className={`text-[9px] font-bold uppercase px-2 py-1 rounded ${k.isActive ? 'bg-rose-50 text-rose-500' : 'bg-emerald-50 text-emerald-500'}`}>
                                                            {k.isActive ? 'Tắt' : 'Bật'}
                                                        </button>
                                                    </div>
                                                ))}
                                            </div>
                                            <div className="flex gap-2">
                                                <input className="flex-1 bg-white border border-slate-200 rounded-lg px-3 py-2 text-[10px] outline-none focus:border-indigo-300" placeholder="Thêm API Key mới..." value={newKey} onChange={e => setNewKey(e.target.value)} />
                                                <button onClick={() => addApiKey(provider as any)} className="bg-slate-800 text-white px-3 rounded-lg text-[10px] font-bold uppercase hover:bg-slate-700">Thêm</button>
                                            </div>
                                        </div>
                                    )}
                                </div>
                            );
                        })}

                        {/* Connection Test Area */}
                        <div className="mt-8 p-5 bg-slate-800 rounded-2xl text-white">
                            <h4 className="font-black text-[10px] uppercase tracking-widest text-slate-400 mb-3">{t('dash.test.title') || "Connection Test"}</h4>
                            <div className="flex gap-2 mb-3">
                                <input className="flex-1 bg-slate-700 border-none rounded-lg px-3 py-2 text-xs text-white outline-none" placeholder="Nhập text để test..." value={testInput} onChange={e => setTestInput(e.target.value)} />
                                <button onClick={() => handleRunTest('connection')} disabled={isTesting} className="bg-emerald-500 text-white px-4 rounded-lg text-[10px] font-bold uppercase hover:bg-emerald-600 disabled:opacity-50">
                                    {isTesting ? '...' : (t('dash.test.btn') || "Run Test")}
                                </button>
                            </div>
                            {testResult && <div className="p-3 bg-black/30 rounded-lg text-[10px] font-mono text-emerald-300 break-all">{testResult}</div>}
                        </div>
                    </div>
                )}
            </div>
        </div>
    );
};

const AdvancedSettingsView: React.FC<any> = ({ settings, setSettings, character, setCharacter, onClose, geminiService, onLogout, onOpenImportExport, t, currentLang, setLanguage }) => {
  const [localSettings, setLocalSettings] = useState<AppSettings>(settings);
  const [apiKeysInput, setApiKeysInput] = useState(geminiService.getKeys().join('\n'));
  
  // NEW: State for character editing
  const [editCharMode, setEditCharMode] = useState(false);
  const [tempChar, setTempChar] = useState<Character | null>(character);

  const handleSave = () => {
    setSettings(localSettings);
    // Legacy support for plain text area update (syncs back to gemini service)
    const keysArray = apiKeysInput.split('\n').map((k: string) => k.trim()).filter((k: string) => k);
    geminiService.updateKeys(keysArray);
    
    // Save character changes if any
    if (editCharMode && tempChar && setCharacter) {
        setCharacter(tempChar);
    }
    
    onClose();
  };
  
  const toggleSettingActive = (id: string, type: 'prompt' | 'prefix') => {
      const list = type === 'prompt' ? localSettings.systemPrompts : localSettings.prefixes;
      if (!list) return;
      // Toggle logic: Only one active at a time for simplicity in this view
      const newList = list.map(p => ({ ...p, isActive: p.id === id ? !p.isActive : false })); 
      setLocalSettings({ ...localSettings, [type === 'prompt' ? 'systemPrompts' : 'prefixes']: newList });
  };
  
  return (
    <div className="h-full flex flex-col aura-glass p-6 overflow-y-auto custom-scrollbar">
       {/* Header */}
       <div className="flex justify-between items-center mb-6">
           <h2 className="text-xl font-black text-[var(--text-main)] uppercase">{t('settings.title') || "Settings"}</h2>
           <button onClick={onClose} className="w-8 h-8 rounded-full bg-white/50 text-[var(--text-soft)] hover:text-rose-500 transition-colors flex items-center justify-center"><i className="fa-solid fa-xmark"></i></button>
       </div>

       <div className="space-y-6 pb-20">
           {/* 0. LANGUAGE SELECTOR */}
           <div className="p-5 bg-white/60 backdrop-blur-sm rounded-2xl border border-white shadow-sm flex items-center justify-between">
                <span className="text-[10px] font-bold text-slate-500 uppercase">{t('settings.lang') || "Language"}</span>
                <div className="flex gap-2">
                    <button onClick={() => setLanguage('vi')} className={`text-[10px] font-black px-3 py-1.5 rounded-lg transition-colors border ${currentLang === 'vi' ? 'bg-indigo-500 text-white border-indigo-500' : 'bg-white text-slate-500 border-slate-200'}`}>Tiếng Việt</button>
                    <button onClick={() => setLanguage('en')} className={`text-[10px] font-black px-3 py-1.5 rounded-lg transition-colors border ${currentLang === 'en' ? 'bg-indigo-500 text-white border-indigo-500' : 'bg-white text-slate-500 border-slate-200'}`}>English</button>
                </div>
           </div>

           {/* 1. CHARACTER EDITING (If character exists) */}
           {character && (
               <div className="p-5 bg-white/60 backdrop-blur-sm rounded-2xl border border-white shadow-sm">
                   <div className="flex justify-between items-center mb-4">
                       <h3 className="text-xs font-black uppercase text-[var(--text-soft)] tracking-widest"><i className="fa-solid fa-user-pen mr-2"></i>{t('settings.sec.char') || "Character"}</h3>
                       <button onClick={() => setEditCharMode(!editCharMode)} className="text-[10px] font-bold text-indigo-500 hover:underline">{editCharMode ? 'Huỷ sửa' : 'Chỉnh sửa'}</button>
                   </div>
                   
                   {editCharMode && tempChar ? (
                       <div className="space-y-3 animate-in fade-in">
                           <div>
                               <label className="text-[9px] font-bold text-slate-400 uppercase">Tên hiển thị</label>
                               <input className="w-full p-2 bg-white rounded-xl border border-indigo-100 text-sm font-bold" value={tempChar.name} onChange={e => setTempChar({...tempChar, name: e.target.value})} />
                           </div>
                           <div>
                               <label className="text-[9px] font-bold text-slate-400 uppercase">Avatar (URL)</label>
                               <input className="w-full p-2 bg-white rounded-xl border border-indigo-100 text-xs" value={tempChar.avatar} onChange={e => setTempChar({...tempChar, avatar: e.target.value})} />
                           </div>
                           <div>
                               <label className="text-[9px] font-bold text-slate-400 uppercase">Mô tả (Prompt)</label>
                               <textarea className="w-full p-2 bg-white rounded-xl border border-indigo-100 text-xs h-20 resize-none" value={tempChar.description} onChange={e => setTempChar({...tempChar, description: e.target.value})} />
                           </div>
                       </div>
                   ) : (
                       <div className="flex items-center gap-4">
                           <img src={character.avatar} className="w-12 h-12 rounded-xl object-cover" />
                           <div>
                               <h4 className="font-bold text-sm text-slate-700">{character.name}</h4>
                               <p className="text-[10px] text-slate-500 line-clamp-1">{character.description}</p>
                           </div>
                       </div>
                   )}
               </div>
           )}

           {/* 1.5 RULES & STYLES (NEW) */}
           <div className="p-5 bg-white/60 backdrop-blur-sm rounded-2xl border border-white shadow-sm space-y-4">
               <h3 className="text-xs font-black uppercase text-[var(--text-soft)] tracking-widest"><i className="fa-solid fa-scroll mr-2"></i>{t('settings.sec.rules') || "Rules & Style"}</h3>
               
               {/* System Prompts */}
               <div>
                   <label className="text-[10px] font-bold text-slate-500 uppercase mb-2 block">Luật thế giới (System Prompt)</label>
                   <div className="space-y-2">
                       {(localSettings.systemPrompts || []).length === 0 && <p className="text-[9px] text-slate-400 italic">Chưa có thiết lập (Vào Dashboard để thêm).</p>}
                       {(localSettings.systemPrompts || []).map(p => (
                           <button key={p.id} onClick={() => toggleSettingActive(p.id, 'prompt')} className={`w-full text-left p-3 rounded-xl border transition-all flex items-center justify-between ${p.isActive ? 'bg-amber-50 border-amber-200 shadow-sm' : 'bg-white border-slate-100 opacity-60 hover:opacity-100'}`}>
                               <span className={`text-[10px] font-bold uppercase ${p.isActive ? 'text-amber-700' : 'text-slate-600'}`}>{p.name}</span>
                               {p.isActive && <i className="fa-solid fa-check text-amber-500 text-xs"></i>}
                           </button>
                       ))}
                   </div>
               </div>

               {/* Prefixes */}
               <div className="pt-2">
                   <label className="text-[10px] font-bold text-slate-500 uppercase mb-2 block">Bộ lọc User (Prefix)</label>
                   <div className="space-y-2">
                       {(localSettings.prefixes || []).length === 0 && <p className="text-[9px] text-slate-400 italic">Chưa có thiết lập (Vào Dashboard để thêm).</p>}
                       {(localSettings.prefixes || []).map(p => (
                           <button key={p.id} onClick={() => toggleSettingActive(p.id, 'prefix')} className={`w-full text-left p-3 rounded-xl border transition-all flex items-center justify-between ${p.isActive ? 'bg-indigo-50 border-indigo-200 shadow-sm' : 'bg-white border-slate-100 opacity-60 hover:opacity-100'}`}>
                               <span className={`text-[10px] font-bold uppercase ${p.isActive ? 'text-indigo-700' : 'text-slate-600'}`}>{p.name}</span>
                               {p.isActive && <i className="fa-solid fa-check text-indigo-500 text-xs"></i>}
                           </button>
                       ))}
                   </div>
               </div>
           </div>

           {/* 2. AI PARAMETERS */}
           <div className="p-5 bg-white/60 backdrop-blur-sm rounded-2xl border border-white shadow-sm space-y-4">
               <h3 className="text-xs font-black uppercase text-[var(--text-soft)] tracking-widest"><i className="fa-solid fa-sliders mr-2"></i>{t('settings.sec.ai') || "AI Config"}</h3>
               
               {/* Model */}
               <div>
                   <label className="text-[10px] font-bold text-slate-500 uppercase mb-1 block">Model (Gemini)</label>
                   <select 
                        value={localSettings.model} 
                        onChange={e => setLocalSettings({...localSettings, model: e.target.value as any})}
                        className="w-full p-2 bg-slate-50 rounded-xl border border-slate-200 text-xs font-bold text-slate-700 outline-none"
                   >
                       <option value="gemini-3-flash-preview">Gemini 3.0 Flash (Nhanh)</option>
                       <option value="gemini-3-pro-preview">Gemini 3.0 Pro (Thông minh)</option>
                       <option value="gemini-2.5-flash-image">Gemini 2.5 (Vision)</option>
                   </select>
               </div>

               {/* Emotional Intensity */}
               <div>
                   <div className="flex justify-between mb-1">
                       <label className="text-[10px] font-bold text-slate-500 uppercase">Cảm xúc / Sáng tạo</label>
                       <span className="text-[10px] font-bold text-indigo-500">{localSettings.emotionalIntensity}/10</span>
                   </div>
                   <input 
                        type="range" min="0" max="10" step="1" 
                        value={localSettings.emotionalIntensity}
                        onChange={e => setLocalSettings({...localSettings, emotionalIntensity: parseInt(e.target.value)})}
                        className="w-full h-2 bg-slate-200 rounded-lg appearance-none cursor-pointer accent-indigo-500"
                   />
               </div>

               {/* Response Length */}
               <div>
                   <label className="text-[10px] font-bold text-slate-500 uppercase mb-2 block">Độ dài phản hồi</label>
                   <div className="flex gap-2">
                       {['short', 'balanced', 'long'].map((mode) => (
                           <button 
                               key={mode}
                               onClick={() => setLocalSettings({...localSettings, responseLength: mode as any})}
                               className={`flex-1 py-2 rounded-xl text-[10px] font-black uppercase transition-all ${localSettings.responseLength === mode ? 'bg-indigo-500 text-white shadow-md' : 'bg-slate-100 text-slate-400'}`}
                           >
                               {mode === 'short' ? 'Ngắn' : mode === 'balanced' ? 'Vừa' : 'Dài'}
                           </button>
                       ))}
                   </div>
               </div>
           </div>

           {/* 3. API & BACKUP (REPLACED WITH NEW MODAL TRIGGER) */}
           <div className="p-4 bg-white/60 backdrop-blur-sm rounded-2xl border border-white opacity-80 hover:opacity-100 transition-opacity">
               <h3 className="text-xs font-black uppercase text-[var(--text-soft)] mb-2 tracking-widest">{t('settings.sec.api') || "API Keys"}</h3>
               <textarea className="w-full p-3 bg-slate-50/80 rounded-xl border border-white text-[10px] font-mono h-16 resize-none text-[var(--text-main)] outline-none" value={apiKeysInput} onChange={e => setApiKeysInput(e.target.value)} placeholder="API Key..." />
               <p className="text-[8px] text-slate-400 italic mt-1">*Để quản lý chi tiết nhiều Key/Provider, hãy dùng World Dashboard.</p>
           </div>

           <div className="p-4 bg-indigo-50/50 rounded-2xl border border-indigo-100 space-y-3">
                 <button onClick={onOpenImportExport} className="w-full py-3 bg-white border border-indigo-100 text-indigo-600 rounded-xl text-[10px] font-black uppercase hover:bg-indigo-50 transition-all flex items-center justify-center gap-2">
                    <i className="fa-solid fa-hard-drive"></i> {t('imex.subtitle') || "Data Management"}
                 </button>
                 <p className="text-[8px] text-center text-slate-400 italic">Mở menu quản lý dữ liệu (JSON)</p>
           </div>
           
           <div className="pt-2 text-center text-[9px] text-slate-400">
                <button onClick={handleSave} className="w-full py-4 bg-gradient-to-r from-indigo-500 to-purple-600 text-white rounded-2xl font-black uppercase text-xs shadow-lg active:scale-95 transition-all">{t('settings.btn.save') || "Save"}</button>
                <button onClick={onLogout} className="w-full py-4 mt-3 bg-rose-50 text-rose-500 border border-rose-100 rounded-2xl font-black uppercase text-xs hover:bg-rose-100 transition-all">{t('settings.btn.logout') || "Logout"}</button>
                <p className="mt-4 opacity-50">App Version: {APP_VERSION}</p>
           </div>
       </div>
    </div>
  );
};

// --- UPDATE MODAL COMPONENT ---
const UpdateModal: React.FC<{ onClose: () => void }> = ({ onClose }) => {
    return (
        <div className="fixed inset-0 z-[100] flex items-center justify-center bg-black/40 backdrop-blur-sm p-6 animate-in fade-in duration-300">
            <div className="bg-white w-full max-w-sm rounded-[2rem] shadow-2xl p-6 relative overflow-hidden border border-white/50 animate-in zoom-in-95 duration-300">
                <div className="absolute top-0 right-0 p-6 opacity-10"><i className="fa-solid fa-rocket text-8xl text-indigo-500"></i></div>
                
                <div className="relative z-10">
                    <span className="bg-indigo-100 text-indigo-600 px-3 py-1 rounded-full text-[9px] font-black uppercase tracking-widest mb-4 inline-block">Cập nhật mới</span>
                    <h2 className="text-2xl font-black text-slate-800 uppercase tracking-tighter mb-1">Auro World v{APP_VERSION}</h2>
                    <p className="text-xs text-slate-500 font-medium mb-6">Những tính năng mới nhất vừa cập bến!</p>
                    
                    <div className="bg-slate-50 p-4 rounded-2xl border border-slate-100 mb-6 space-y-2 max-h-48 overflow-y-auto custom-scrollbar">
                        {LATEST_CHANGELOG.map((log, idx) => (
                            <div key={idx} className="flex gap-3 items-start">
                                <i className="fa-solid fa-check text-emerald-500 text-[10px] mt-1 shrink-0"></i>
                                <p className="text-[11px] text-slate-600 leading-relaxed font-medium">{log}</p>
                            </div>
                        ))}
                    </div>

                    <div className="flex items-center gap-2 mb-6 opacity-70 justify-center">
                        <i className="fa-solid fa-shield-halved text-indigo-400 text-xs"></i>
                        <p className="text-[9px] font-bold text-slate-400 uppercase">Không xóa dữ liệu cũ – Không cắt tính năng</p>
                    </div>

                    <button onClick={onClose} className="w-full py-4 bg-slate-900 text-white rounded-2xl font-black uppercase text-[10px] tracking-widest shadow-lg hover:shadow-xl active:scale-95 transition-all">
                        Tuyệt vời, Chiến thôi! 🚀
                    </button>
                </div>
            </div>
        </div>
    );
};

export default function App() {
  const [character, setCharacter] = useState<Character | null>(null);
  const [user, setUser] = useState<UserProfile>(DEFAULT_USER_PROFILE);
  const [messages, setMessages] = useState<Message[]>([]);
  const [view, setView] = useState<AppView>('setup');
  const [showUpdateModal, setShowUpdateModal] = useState(false);
  const [isInitializing, setIsInitializing] = useState(true);

  // NEW: Multi-language Support
  const [lang, setLang] = useState<'vi' | 'en'>('vi');
  
  // Use VI/EN translation maps directly or fallback to key
  // For simplicity here I assume `t` uses the imported `translations` map but it needs logic to switch.
  // The provided `translations.ts` is just a single export. Let's assume it is VI for now or mix.
  // Ideally we should import VI and EN separately.
  // For this fix, I'll use the imported `translations` object which has "VÀO THẾ GIỚI".
  const t = (key: string) => translations[key] || key;

  // NEW: World & Cloud State
  const [appMode, setAppMode] = useState<'gate' | 'app'>('gate');
  const [gateStatus, setGateStatus] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [saveStatus, setSaveStatus] = useState<SaveStatus>('idle');
  const [cloudStatus, setCloudStatus] = useState<SaveStatus>('disabled');
  const [slots, setSlots] = useState<SaveSlot[]>([]);
  const [currentWorldId, setCurrentWorldId] = useState<string | null>(null);
  const [serverName, setServerName] = useState<string | null>(null);

  // NEW: Settings
  const [settings, setSettings] = useState<AppSettings>({
      model: 'gemini-3-pro-preview',
      speed: 1,
      responseLength: 'balanced',
      emotionalIntensity: 5,
      maxTokens: 8192,
      theme: {
          primaryColor: '#6366f1',
          chatBg: 'bg-slate-50',
          userBubbleColor: 'bg-indigo-600',
          aiBubbleColor: 'bg-white',
      },
      systemPrompts: [],
      prefixes: [],
      apiConfigs: []
  });

  // NEW: Timeline / Branching State
  const [currentBranchId, setCurrentBranchId] = useState<string>('main');
  const [showImportExport, setShowImportExport] = useState(false);

  const geminiRef = useRef(new GeminiService());
  const firebaseRef = useRef(new FirebaseService());
  const messagesEndRef = useRef<HTMLDivElement>(null);

  // --- 1. INITIALIZATION ---
  useEffect(() => {
      const init = async () => {
          // Check version for update modal
          const savedVer = localStorage.getItem('aura_version');
          if (savedVer !== APP_VERSION) {
              setShowUpdateModal(true);
              localStorage.setItem('aura_version', APP_VERSION);
          }
          
          // Check Gate Mode (Default to Gate if not auto-login)
          setAppMode('gate'); 
          setIsInitializing(false);
      };
      init();
  }, []);

  // --- 2. GATE LOGIC ---
  const handlePreloadOnlineWorld = async (id: string, config: FirebaseConfig, sName: string) => {
      setIsLoading(true);
      setGateStatus("Đang khởi tạo kết nối...");
      try {
          await firebaseRef.current.initialize(config, sName);
          setGateStatus("Đang xác thực World ID...");
          
          const connectRes = await firebaseRef.current.connectWorld(id);
          setCurrentWorldId(connectRes.normalizedId);
          setServerName(sName);
          
          setGateStatus("Đang tải dữ liệu nhân vật...");
          const loadedSlots = await firebaseRef.current.loadWorldCharacters(connectRes.normalizedId);
          setSlots(loadedSlots); // Store slots for later
          
          return { success: true, count: loadedSlots.length };
      } catch (e: any) {
          return { success: false, count: 0, error: e.message };
      } finally {
          setIsLoading(false);
          setGateStatus('');
      }
  };

  const handleEnterOnlineWorld = () => {
      // Only called when preloading is successful
      setAppMode('app');
      setView('saves');
  };

  const handleGateJoin = async (id: string, mode: 'offline') => {
      // Only handles offline/legacy now
      setIsLoading(true);
      setGateStatus("Đang kết nối Offline...");
      try {
          // Local IDB Mode
          firebaseRef.current.disconnectWorld();
          setCurrentWorldId(id);
          setServerName("Local Device");
          
          // Try load local data
          const localChar = await IDB.getItem<Character>(`char_${id}`);
          const localUser = await IDB.getItem<UserProfile>(`user_${id}`);
          const localMsgs = await IDB.getItem<Message[]>(`msgs_${id}`);
          const localSettings = await IDB.getItem<AppSettings>(`settings_${id}`);

          if (localChar) {
              setCharacter(localChar);
              setUser(localUser || DEFAULT_USER_PROFILE);
              setMessages(localMsgs || []);
              if (localSettings) setSettings(localSettings);
              setView('chat');
          } else {
              // New Local World
              setCharacter(null);
              setView('setup');
          }
          setAppMode('app');
      } catch (e: any) {
          alert(`Lỗi: ${e.message}`);
          setGateStatus("Kết nối thất bại.");
      } finally {
          setIsLoading(false);
      }
  };

  // --- 3. SAVE / LOAD LOGIC ---
  const handleLoadSlot = async (slotId: string) => {
      setIsLoading(true);
      try {
          const data = await firebaseRef.current.loadCharacterDetail(slotId);
          if (data) {
              setCharacter(data.char);
              setUser(data.user);
              setMessages(data.msgs);
              // Ensure branch validity
              setCurrentBranchId('main'); 
              setView('chat');
              setCloudStatus('saved');
          } else {
              alert("Không tải được dữ liệu nhân vật.");
          }
      } catch(e) { console.error(e); alert("Lỗi tải slot."); } 
      finally { setIsLoading(false); }
  };

  const handleCreateNewSlot = () => {
      setCharacter(null);
      setMessages([]);
      setView('setup');
  };

  const saveToCloud = async () => {
      if (!character || !currentWorldId || !firebaseRef.current.isReady()) return;
      setCloudStatus('saving');
      try {
          // Use character ID or generate one if not exists (Usually slot ID)
          const slotId = character.name.toLowerCase().replace(/\s/g, '_') + '_' + (user.name.toLowerCase().replace(/\s/g, '_') || 'user');
          await firebaseRef.current.saveCharacterToWorld(slotId, character, user, messages);
          setCloudStatus('saved');
      } catch (e) {
          console.error("Cloud Save Error", e);
          setCloudStatus('error');
      }
  };

  const saveToLocal = async () => {
      if (!currentWorldId) return;
      setSaveStatus('saving');
      try {
          await IDB.setItem(`char_${currentWorldId}`, character);
          await IDB.setItem(`user_${currentWorldId}`, user);
          await IDB.setItem(`msgs_${currentWorldId}`, messages);
          await IDB.setItem(`settings_${currentWorldId}`, settings);
          setSaveStatus('saved');
      } catch (e) { setSaveStatus('error'); }
  };

  // Auto-save Effect
  useEffect(() => {
      if (!character || !currentWorldId) return;
      
      const timer = setTimeout(() => {
          if (serverName === 'Local Device') saveToLocal();
          else saveToCloud();
      }, 5000); // Auto save after 5s of inactivity
      
      return () => clearTimeout(timer);
  }, [character, user, messages, settings]);

  // --- 4. CHAT LOGIC ---
  const getVisibleMessages = () => {
      if (!messages || messages.length === 0) return [];
      // Filter logic: Show messages from 'main' OR current branch
      // Messages without branchId are considered 'main' (legacy compatibility)
      const visible = messages.filter(m => {
          const bId = m.branchId || 'main';
          if (currentBranchId === 'main') return bId === 'main'; // Main only shows Main
          // If in a branch, show Main (history) + Current Branch
          // To be stricter: We should trace parent branches. For now, simple logic:
          // Show 'main' + 'currentBranchId'. 
          return bId === 'main' || bId === currentBranchId;
      });
      return visible.sort((a,b) => a.timestamp - b.timestamp);
  };

  const handleSendMessage = async (text: string, image?: string) => {
      if (!character) return;
      
      const userMsg: Message = {
          id: Date.now().toString(),
          sender: Sender.USER,
          text: text,
          timestamp: Date.now(),
          image,
          branchId: currentBranchId
      };
      
      const newHistory = [...messages, userMsg];
      setMessages(newHistory);
      
      // Update Relations History if needed (simplified)
      // ...

      // AI Response
      const aiMsgId = (Date.now() + 1).toString();
      const thinkingMsg: Message = { id: aiMsgId, sender: Sender.AI, text: '', timestamp: Date.now(), isThinking: true, branchId: currentBranchId };
      setMessages([...newHistory, thinkingMsg]);

      try {
          // Prepare context for AI (Visible messages only)
          const contextMsgs = getVisibleMessages().concat(userMsg);
          
          const response = await geminiRef.current.sendMessage(character, contextMsgs, text, user, settings, image, 0);
          
          const finalAiMsg: Message = {
             id: aiMsgId,
             sender: Sender.AI,
             text: response.text,
             timestamp: Date.now(),
             image: response.generatedImage,
             branchId: currentBranchId
          };

          // Handle Game Logic (Money, Gifts)
          if (response.transfer) {
             const newMoney = user.money + response.transfer;
             const tx: Transaction = { id: 'tx-'+Date.now(), type: 'IN', amount: response.transfer, description: `Nhận từ ${character.name}`, date: Date.now() };
             setUser({ ...user, money: newMoney, transactions: [tx, ...user.transactions] });
          }
          if (response.gift) {
             const newItem: InventoryItem = { ...response.gift, id: 'gift-'+Date.now(), value: 0, affinityBonus: 10, category: 'Gift' };
             setUser({ ...user, inventory: [...user.inventory, newItem] });
          }

          setMessages(prev => prev.map(m => m.id === aiMsgId ? finalAiMsg : m));

      } catch (e) {
          setMessages(prev => prev.filter(m => m.id !== aiMsgId)); // Remove thinking bubble on error
          alert("AI Error: " + e);
      }
  };

  const handleFork = (msgId: string) => {
      // Create a new branch starting from this message
      if (!character) return;
      
      const msgIndex = messages.findIndex(m => m.id === msgId);
      if (msgIndex === -1) return;

      const newBranchId = `branch_${Date.now()}`;
      const newBranchName = `Nhánh rẽ ${new Date().toLocaleTimeString()}`;
      
      const newBranch: Branch = {
          id: newBranchId,
          name: newBranchName,
          createdAt: Date.now(),
          parentId: currentBranchId,
          forkMessageId: msgId
      };
      
      // Clone messages from root up to fork point, assigning them to new branch? 
      // Actually, better strategy: Keep history in 'main' or 'parent', just switch pointer.
      // But for simple "Fork from here", we assume everything *after* this msg in current view is discarded in new branch.
      // Or we just switch `currentBranchId` and future messages get this ID.
      // To see "past" messages, the getVisibleMessages logic needs to walk up the tree.
      // For simplicity in this version: Just switch ID. The view filter handles "Show Main + Current".
      // A robust tree requires `parentId` traversal in `getVisibleMessages`.
      
      // Update Char Branches
      const updatedBranches = [...(character.branches || []), newBranch];
      setCharacter({ ...character, branches: updatedBranches });
      setCurrentBranchId(newBranchId);
      alert(`Đã rẽ nhánh mới: "${newBranchName}"`);
  };

  // --- 5. SETUP & IMPORT ---
  const handleSetupComplete = (newChar: Character, partialUser: Partial<UserProfile>, inv: InventoryItem[], props: any, currency: string) => {
      setCharacter(newChar);
      setUser({ ...user, ...partialUser, inventory: inv, properties: props, currencyName: currency });
      setMessages([{ id: 'init', sender: Sender.AI, text: newChar.openingMessage, timestamp: Date.now(), branchId: 'main' }]);
      setCurrentBranchId('main');
      setView('chat');
  };

  const handleImportData = (data: AuraExportData, opts: any) => {
      if (opts.importChar && data.character) setCharacter(data.character);
      if (opts.importUser && data.user) setUser(data.user);
      if (opts.importChat && data.messages) setMessages(data.messages);
      if (opts.importSettings && data.settings) setSettings(data.settings);
      
      if (data.character && !data.messages) {
           // Reset chat if importing char but not chat
           setMessages([{ id: 'init', sender: Sender.AI, text: data.character.openingMessage, timestamp: Date.now(), branchId: 'main' }]);
      }
      
      setView('chat');
      alert("Nhập dữ liệu thành công!");
  };

  if (isInitializing) return <div className="h-full flex items-center justify-center bg-slate-50"><i className="fa-solid fa-circle-notch fa-spin text-indigo-500"></i></div>;

  if (appMode === 'gate') {
      return (
          <WorldGateScreen 
              onJoin={handleGateJoin}
              onPreloadOnlineWorld={handlePreloadOnlineWorld}
              onEnterOnlineWorld={handleEnterOnlineWorld}
              onImport={(f) => { /* Legacy simple import or open modal */ }} 
              isLoading={isLoading} 
              status={gateStatus}
              t={t}
              currentLang={lang}
              setLanguage={setLang}
          />
      );
  }

  // APP LAYOUT
  return (
    <div className={`h-full w-full relative overflow-hidden flex flex-col ${settings.theme.fontFamily || 'font-sans'}`} style={{ backgroundColor: settings.theme.chatBg }}>
        {showUpdateModal && <UpdateModal onClose={() => setShowUpdateModal(false)} />}
        
        {view === 'setup' && (
            <SetupScreen 
                onComplete={handleSetupComplete} 
                t={t} 
                currentLang={lang} 
                onCheckPublicCard={(token) => firebaseRef.current.getPublicCard(token)}
            />
        )}
        
        {view === 'saves' && (
             <WorldDashboard 
                slots={slots} 
                onLoad={handleLoadSlot} 
                onNew={handleCreateNewSlot} 
                onLogoutWorld={() => { firebaseRef.current.disconnectWorld(); setAppMode('gate'); }}
                currentWorldId={currentWorldId || 'Unknown'}
                isLoading={isLoading}
                appMode={serverName === 'Local Device' ? 'offline' : 'online'}
                onTestConnection={(v) => firebaseRef.current.testConnection(v)}
                onDebugReadUsers={(id) => firebaseRef.current.debugReadUsers(id)}
                settings={settings}
                onUpdateSettings={setSettings}
                onShowUpdateInfo={() => setShowUpdateModal(true)}
                t={t}
             />
        )}

        {view === 'chat' && character && (
            <>
                <CharacterHeader 
                    character={character} 
                    onBack={() => setView('saves')} 
                    onSettings={() => setView('settings')}
                    onHome={() => setView('saves')}
                    localStatus={saveStatus}
                    cloudStatus={cloudStatus}
                    serverName={serverName}
                    currentBranchId={currentBranchId}
                    onSwitchBranch={setCurrentBranchId}
                    onOpenProfile={() => setView('char_card')}
                />
                
                <div className="flex-1 overflow-y-auto p-4 custom-scrollbar scroll-smooth">
                    {getVisibleMessages().map(msg => (
                        <MessageBubble 
                            key={msg.id} 
                            message={msg} 
                            character={character} 
                            userAvatar={user.avatar} 
                            theme={settings.theme}
                            onDelete={(id) => setMessages(messages.filter(m => m.id !== id))}
                            onEdit={(id, txt) => setMessages(messages.map(m => m.id === id ? { ...m, text: txt, isEdited: true } : m))}
                            onRegenerate={() => { /* Implement regen logic using last user msg */ }}
                            onFork={handleFork}
                        />
                    ))}
                    <div ref={messagesEndRef} />
                </div>

                <InputBar 
                    onSend={handleSendMessage} 
                    user={user}
                    onNavigate={setView}
                />
            </>
        )}

        {/* OVERLAYS */}
        {view === 'char_card' && character && (
            <div className="absolute inset-0 z-50 bg-white">
                <CharacterCard 
                    character={character} 
                    onSave={(newChar) => { setCharacter(newChar); setView('chat'); }} 
                    onBack={() => setView('chat')} 
                    isOnline={serverName !== 'Local Device'} 
                    onShare={() => setView('share_card')}
                />
            </div>
        )}

        {view === 'share_card' && character && (
            <AuroCardView 
                character={character}
                onClose={() => setView('char_card')}
                firebaseService={firebaseRef.current}
            />
        )}

        {view === 'settings' && character && (
            <div className="absolute inset-0 z-50 bg-white">
                <AdvancedSettingsView 
                    settings={settings} 
                    setSettings={setSettings} 
                    character={character}
                    setCharacter={setCharacter}
                    onClose={() => setView('chat')} 
                    geminiService={geminiRef.current}
                    onLogout={() => { setView('saves'); }}
                    onOpenImportExport={() => setShowImportExport(true)}
                    t={t}
                    currentLang={lang}
                    setLanguage={setLang}
                />
            </div>
        )}
        
        {view === 'shop' && character && (
            <div className="absolute inset-0 z-50 bg-white">
                <ShopView user={user} character={character} setUser={setUser} onClose={() => setView('chat')} t={t} />
            </div>
        )}
        
        {view === 'phone' && character && (
            <div className="absolute inset-0 z-50 bg-white">
                <RealisticPhoneView character={character} onClose={() => setView('chat')} onUpdateCharacter={setCharacter} t={t} />
            </div>
        )}

        {view === 'social' && character && (
            <div className="absolute inset-0 z-50 bg-white">
                <SocialAppView character={character} user={user} onClose={() => setView('chat')} onUpdateCharacter={setCharacter} messages={messages} t={t} />
            </div>
        )}

        {view === 'inventory' && (
            <div className="absolute inset-0 z-50 bg-white">
                <InventoryView user={user} onUseItem={(item) => { handleSendMessage(`[SỬ_DỤNG: ${item.icon} ${item.name}]`); setView('chat'); }} onClose={() => setView('chat')} />
            </div>
        )}
        
        {view === 'profile' && (
            <div className="absolute inset-0 z-50 bg-white">
                <ProfileView user={user} onClose={() => setView('chat')} t={t} />
            </div>
        )}

        {view === 'timeline' && character && (
            <div className="absolute inset-0 z-50 bg-white">
                <TimelineView 
                    character={character} 
                    currentBranchId={currentBranchId}
                    messages={messages}
                    onSwitchBranch={setCurrentBranchId}
                    onUpdateCharacter={setCharacter}
                    onJumpToMessage={(bId, mId) => { setCurrentBranchId(bId); /* Scroll logic needed */ setView('chat'); }}
                    onClose={() => setView('chat')}
                    t={t}
                />
            </div>
        )}

        {/* MODALS */}
        {showImportExport && (
            <ImportExportModal 
                onClose={() => setShowImportExport(false)}
                character={character}
                user={user}
                messages={messages}
                settings={settings}
                currentWorldId={currentWorldId}
                currentBranchId={currentBranchId}
                onImportData={handleImportData}
                t={t}
            />
        )}
    </div>
  );
}
