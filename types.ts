
export enum Sender {
  USER = 'USER',
  AI = 'AI',
  SYSTEM = 'SYSTEM',
  SHOPKEEPER = 'SHOPKEEPER'
}

export type Mood = 'Hạnh phúc' | 'Buồn' | 'Giận dữ' | 'Ghen tuông' | 'Mệt mỏi' | 'Nghịch ngợm';
export type SaveStatus = 'idle' | 'saving' | 'saved' | 'error' | 'disabled';

// NEW: Firebase Configuration Type
export interface FirebaseConfig {
  apiKey: string;
  authDomain: string;
  projectId: string;
  storageBucket: string;
  messagingSenderId: string;
  appId: string;
  measurementId?: string;
}

export interface BehaviorLimits {
  jealousy: number;
  possessiveness: number;
  initiative: number;
  lying: number;
  sarcasm: number;
  romantic: number;
  stoic: number;
}

export interface SocialComment {
  id: string;
  authorName: string;
  avatar: string;
  content: string;
  timestamp: number;
  isUser: boolean;
}

export interface SocialPost {
  id: string;
  authorId: string; // 'CHAR', 'USER', or NPC ID
  authorName: string;
  avatar: string;
  content: string;
  image?: string;
  likes: number;
  comments: SocialComment[];
  timestamp: number;
}

export interface Notification {
  id: string;
  type: 'LIKE' | 'COMMENT' | 'MENTION';
  actorName: string;
  actorAvatar: string;
  content: string;
  timestamp: number;
  isRead: boolean;
}

export interface Relation {
  id: string;
  name: string;
  type: 'Gia đình' | 'Công việc' | 'Bạn bè' | 'Sư môn' | 'Kẻ thù';
  avatar?: string;
  description: string;
  lastMessage?: string;
  history?: { sender: 'CHAR' | 'NPC', text: string, time: string }[]; 
  affinityWithChar: number;
}

export interface DiaryEntry {
  date: number;
  content: string;
  mood: Mood;
}

export interface MessageVersion {
  text: string;
  image?: string;
  timestamp: number;
}

export interface Message {
  id: string;
  sender: Sender;
  text: string;
  timestamp: number;
  image?: string;
  isReaction?: boolean;
  // New fields for advanced chat features
  isThinking?: boolean;
  isEdited?: boolean;
  versions?: MessageVersion[];
  currentVersionIndex?: number;
  // NEW: Branching support
  branchId?: string; // ID of the branch this message belongs to
}

// NEW: Branch Definition
export interface Branch {
  id: string;
  name: string; // e.g., "Nhánh chính", "Nhánh phụ 1"
  note?: string; // NEW: Ghi chú cho nhánh
  parentId?: string; // ID of the parent branch (undefined if root)
  forkMessageId?: string; // The ID of the message *after which* this branch starts
  createdAt: number;
}

export interface InventoryItem {
  id: string;
  name: string;
  icon: string;
  description: string;
  value: number;
  affinityBonus: number;
  category: string;
  quantity?: number;
  rarity?: 'Thường' | 'Hiếm' | 'Cực hiếm' | 'Huyền thoại' | 'Độc bản';
}

export interface Property {
  id: string;
  name: string;
  type: string; // Villa, Castle, Cave, Apartment
  location: string;
  value: number;
  image: string; // URL or Emoji representing the type
  description: string;
}

export interface Transaction {
  id: string;
  type: 'IN' | 'OUT'; // IN = Nhận, OUT = Chi
  amount: number;
  description: string; // Vd: "Nhận từ Dạ Thần", "Mua nhẫn kim cương"
  date: number;
  relatedItem?: string; // Tên vật phẩm nếu có
}

export interface OrderHistory {
  id: string;
  date: number;
  items: InventoryItem[];
  total: number;
  shopkeeper?: string;
}

export interface ThemeConfig {
  primaryColor: string;
  chatBg: string;
  userBubbleColor: string;
  aiBubbleColor: string;
  wallpaper?: string;
  fontFamily?: string;
  bubbleRadius?: string;
  borderStyle?: string;
  bubbleEffect?: 'none' | 'glow' | 'shadow';
}

export interface ShopNPC {
  id: string;
  name: string;
  avatar: string;
  specialty: string;
  personality: string;
  greeting: string;
}

export interface WorldContext {
  currency: string;
  shopNPCs: ShopNPC[];
  shopItems: InventoryItem[];
}

export interface Character {
  name: string;
  avatar: string;
  description: string;
  openingMessage: string;
  relationshipScore: number; // No longer capped at 100. Level = Math.floor(score/100) + 1
  maxScore: number; // Used for progress bar calculation within a level (usually 100)
  status: string;
  hearts: number;
  money: number;
  inventory: InventoryItem[];
  properties: Property[];
  transactions: Transaction[]; // NEW: History of money flow
  socialPosts: SocialPost[]; 
  notifications: Notification[]; 
  memories?: string[];
  mood: Mood;
  behavior: BehaviorLimits;
  diary: DiaryEntry[];
  relations: Relation[];
  world: WorldContext;
  // NEW: Branching storage
  branches?: Branch[];
}

export interface UserProfile {
  name: string;
  avatar: string;
  description: string;
  appearance?: string;
  money: number;
  currencyName: string; 
  inventory: InventoryItem[];
  properties: Property[];
  transactions: Transaction[]; // NEW: History of money flow
  purchaseHistory: OrderHistory[];
}

// NEW: Save Slot Interface
export interface SaveSlot {
  id: string;
  charName: string;
  charAvatar: string;
  userName: string;
  lastPlayed: number;
  level: number;
}

export type AppView = 'chat' | 'settings' | 'phone' | 'inventory' | 'shop' | 'setup' | 'timeline' | 'profile' | 'cart' | 'history' | 'social' | 'saves' | 'char_card' | 'share_card';

// --- NEW TYPES FOR WORLD DASHBOARD ---
export interface PromptPreset {
  id: string;
  name: string;
  content: string;
  isActive: boolean;
}

export interface ApiKeyData {
  value: string;
  isActive: boolean;
  isDepleted?: boolean;
}

export interface ApiProviderConfig {
  provider: 'gemini' | 'claude' | 'chatgpt' | 'deepseek';
  keys: ApiKeyData[];
  activeModel: string;
  isEnabled: boolean;
}

export interface AppSettings {
  language?: 'vi' | 'en'; // NEW: Language setting
  model: 'gemini-3-flash-preview' | 'gemini-3-pro-preview' | 'gemini-2.5-flash-image';
  speed: number;
  responseLength: 'short' | 'balanced' | 'long';
  emotionalIntensity: number;
  maxTokens: number;
  systemPrefix?: string; // Legacy
  theme: ThemeConfig;
  
  // NEW: World Dashboard Settings
  systemPrompts?: PromptPreset[];
  prefixes?: PromptPreset[];
  apiConfigs?: ApiProviderConfig[];
}

// --- IMPORT / EXPORT TYPES ---
export interface ExportOptions {
  includeCharacter: boolean;
  chatMode: 'none' | 'current_branch' | 'all';
  includeWorld: boolean; // NPCs, Social
  includeSystem: boolean; // Settings, Prompts, Prefixes
  includeUser: boolean; // Profile, Inventory
  hideKeys: boolean;
  hideWorldId: boolean;
}

export interface AuraExportData {
  meta: {
    version: string;
    timestamp: number;
    platform: 'AuraWorld' | 'AuroWorld'; // Allow both legacy and new platform name
    type: 'FULL' | 'CUSTOM';
  };
  character?: Character;
  user?: UserProfile;
  messages?: Message[];
  settings?: AppSettings;
  worldId?: string;
}

// --- NEW: AURO CARD (PUBLIC SHARE) ---
export interface AuroCardData {
  publicId: string; // Token
  name: string;
  avatar: string;
  role: string;
  shortDesc: string;
  context: string; // Brief world setting
  creatorName?: string;
  createdAt: number;
  
  // Full import data (only accessible if token is valid)
  fullCharacterData?: Character; // Sans private data
}
