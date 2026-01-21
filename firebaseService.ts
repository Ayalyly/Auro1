
import { initializeApp, FirebaseApp, deleteApp, getApp, getApps } from "firebase/app";
import { getAuth, signInAnonymously, onAuthStateChanged, User, Auth } from "firebase/auth";
import { 
  getFirestore, 
  doc, 
  getDoc, 
  setDoc, 
  collection, 
  getDocs, 
  query, 
  Firestore, 
  initializeFirestore, 
  persistentLocalCache
} from "firebase/firestore";
import { SaveSlot, Character, UserProfile, Message, FirebaseConfig, AuroCardData } from "../types";

// AURO CHARACTER REGISTRY CONFIG (PUBLIC LIBRARY)
const REGISTRY_CONFIG = {
  apiKey: "AIzaSyCUGJGot0JSmLLe3DhlfHDwRnLgPwKKmcM",
  authDomain: "auro-card-public-library.firebaseapp.com",
  projectId: "auro-card-public-library",
  storageBucket: "auro-card-public-library.firebasestorage.app",
  messagingSenderId: "228225418821",
  appId: "1:228225418821:web:bdd9a4c557fdd5d4fd852c"
};

const DEFAULT_WORLD_CONTEXT = {
    currency: "Xu",
    shopNPCs: [],
    shopItems: []
};

export class FirebaseService {
  private app: FirebaseApp | undefined;
  private auth: Auth | undefined;
  private db: Firestore | undefined;
  
  // Registry Independent Instances
  private registryApp: FirebaseApp | undefined;
  private registryDb: Firestore | undefined;

  private currentUser: User | null = null;
  private currentWorldId: string | null = null;
  private isInitialized: boolean = false;
  private serverName: string = "Offline";

  constructor() {
    // Lazy init
  }

  // UPDATED: Accept dynamic config and server name
  public async initialize(config: FirebaseConfig, serverName: string) {
    // If already initialized with SAME config, do nothing
    if (this.isInitialized && this.serverName === serverName) return;

    // If initialized but DIFFERENT config, delete old app first
    if (this.app) {
        try {
            await deleteApp(this.app);
            this.isInitialized = false;
            this.currentUser = null;
            console.log("Cleaned up previous Firebase instance.");
        } catch (e) {
            console.warn("Error deleting old app:", e);
        }
    }
    
    try {
        this.app = initializeApp(config);
        this.auth = getAuth(this.app);
        
        // Initialize Firestore with persistent cache to handle offline/connection issues gracefully
        this.db = initializeFirestore(this.app, {
            localCache: persistentLocalCache(),
            experimentalForceLongPolling: true, 
        });
        
        this.isInitialized = true;
        this.serverName = serverName;

        onAuthStateChanged(this.auth, (user) => {
            this.currentUser = user;
        });
        console.log(`Connected to Server: ${serverName}`);
    } catch (e) {
        console.error("Firebase Init Failed:", e);
        this.isInitialized = false;
        throw e;
    }
  }
  
  // --- NEW: REGISTRY INITIALIZATION ---
  private initRegistry() {
      if (this.registryDb) return;
      
      try {
          // Check if app named 'AuroRegistry' already exists to avoid dup error
          const existingApps = getApps();
          const found = existingApps.find(a => a.name === 'AuroRegistry');
          
          if (found) {
              this.registryApp = found;
          } else {
              this.registryApp = initializeApp(REGISTRY_CONFIG, "AuroRegistry");
          }
          
          this.registryDb = getFirestore(this.registryApp);
          console.log("Connected to Auro Character Registry");
      } catch (e) {
          console.error("Registry Init Failed:", e);
          throw new Error("Không thể kết nối Thư viện Công khai.");
      }
  }

  public getServerName(): string {
      return this.serverName;
  }

  public isReady(): boolean {
      return this.isInitialized;
  }

  // Helper: Chuẩn hoá ID để tránh lỗi Case Sensitive
  private normalizeId(id: string): string {
      if (!id) return "";
      return id.trim().toLowerCase().replace(/\s+/g, '-').replace(/[^a-z0-9-]/g, '');
  }

  // --- 1. CORE SANITIZATION ---
  private sanitizePayload(data: any): any {
    if (data === undefined) return null;
    if (data === null) return null;
    
    // Pass through primitives
    if (typeof data !== 'object') return data;
    
    // Handle Array
    if (Array.isArray(data)) {
        return data.map(item => this.sanitizePayload(item));
    }
    
    // Handle Date (Convert to timestamp to be safe for JSON/Storage)
    if (data instanceof Date) {
        return data.getTime();
    }

    // STRICT CHECK: Only process plain objects. 
    // This prevents circular references from DOM Nodes, Events, custom Classes, or Internal Firebase objects (like Q$1).
    if (Object.prototype.toString.call(data) !== '[object Object]') {
        return null; // Drop unsafe objects
    }

    const cleanObj: any = {};
    Object.keys(data).forEach(key => {
      const value = data[key];
      // Skip functions
      if (typeof value === 'function') return;
      cleanObj[key] = this.sanitizePayload(value);
    });
    return cleanObj;
  }

  // --- 2. IMAGE COMPRESSION (HIGH QUALITY PRESERVED) ---
  // Modified to prioritize quality. Only resizes if truly massive or over limits.
  private async compressBase64(base64: string, maxWidth = 1200, quality = 0.9): Promise<string> {
      if (!base64 || !base64.startsWith('data:image')) return base64;
      
      // Skip compression for images < 500KB to preserve exact original bits
      if (base64.length < 500 * 1024) return base64;

      return new Promise((resolve) => {
          const img = new Image();
          img.src = base64;
          img.onload = () => {
              const canvas = document.createElement('canvas');
              let width = img.width;
              let height = img.height;
              
              // Only resize if dimensions significantly exceed target
              if (width > maxWidth || height > maxWidth) {
                  const ratio = width / height;
                  if (ratio > 1) {
                      width = maxWidth;
                      height = maxWidth / ratio;
                  } else {
                      height = maxWidth;
                      width = maxWidth * ratio;
                  }
              }
              
              canvas.width = width;
              canvas.height = height;
              const ctx = canvas.getContext('2d');
              if (ctx) {
                  // High quality smoothing
                  ctx.imageSmoothingEnabled = true;
                  ctx.imageSmoothingQuality = 'high';
                  ctx.drawImage(img, 0, 0, width, height);
                  
                  // Convert to JPEG with high quality
                  resolve(canvas.toDataURL('image/jpeg', quality));
              } else { resolve(base64); }
          };
          img.onerror = () => { resolve(base64); }; // Fallback to original on error
      });
  }

  // Prepare full character object for saving (Compress all images inside)
  private async compressCharacterData(char: Character): Promise<Character> {
      const newChar = { ...char };
      
      // 1. Compress Main Avatar - HIGH QUALITY (1500px, 0.95)
      // This ensures Auro Card and Avatar look crisp on all devices.
      if (newChar.avatar) newChar.avatar = await this.compressBase64(newChar.avatar, 1500, 0.95);

      // 2. Compress Relations Avatars - Medium Quality (400px)
      // Increased from 150px to ensure they look good in contact lists/chats
      if (newChar.relations) {
          newChar.relations = await Promise.all(newChar.relations.map(async (r) => ({
              ...r,
              avatar: r.avatar ? await this.compressBase64(r.avatar, 400, 0.85) : r.avatar
          })));
      }

      // 3. Compress Shop NPCs - Medium Quality (400px)
      if (newChar.world && newChar.world.shopNPCs) {
          newChar.world.shopNPCs = await Promise.all(newChar.world.shopNPCs.map(async (n) => ({
              ...n,
              avatar: n.avatar ? await this.compressBase64(n.avatar, 400, 0.85) : n.avatar
          })));
      }

      // 4. Compress Inventory Icons (Small)
      if (newChar.inventory) {
          newChar.inventory = await Promise.all(newChar.inventory.map(async (i) => ({
              ...i,
              icon: i.icon.startsWith('data:') ? await this.compressBase64(i.icon, 200, 0.8) : i.icon
          })));
      }

      return newChar;
  }

  // --- 3. FIREBASE OPERATIONS ---
  
  disconnectWorld() {
      this.currentWorldId = null;
  }
  
  getCurrentWorldId() {
      return this.currentWorldId;
  }

  // NEW: Check existance ONLY (Lightweight)
  async checkWorldExists(rawWorldId: string): Promise<boolean> {
      if (!this.isInitialized) throw new Error("Chưa kết nối Server");
      try {
          if (!rawWorldId || rawWorldId.trim().length === 0) return false;
          const normalizedId = this.normalizeId(rawWorldId);
          const worldRef = doc(this.db!, "auro_worlds", normalizedId);
          const snap = await getDoc(worldRef);
          return snap.exists();
      } catch (e: any) {
          // Gracefully handle offline scenario
          if (e.code === 'unavailable' || e.message?.includes('offline')) {
             console.warn("Offline check skipped: Client is offline");
             return false;
          }
          console.error("Check exists error", e);
          return false;
      }
  }

  async connectWorld(rawWorldId: string): Promise<{normalizedId: string, message: string}> {
    if (!this.isInitialized) throw new Error("Chưa khởi tạo kết nối Server");
    try {
      if (!rawWorldId || rawWorldId.trim().length === 0) throw new Error("ID Aura không hợp lệ");
      
      const normalizedId = this.normalizeId(rawWorldId);
      this.currentWorldId = normalizedId;
      
      if (!this.currentUser && this.auth) {
          try {
              // Wrap Auth in timeout to avoid indefinite hanging
              const authPromise = signInAnonymously(this.auth);
              const authTimeout = new Promise((_, reject) => setTimeout(() => reject(new Error("Auth timeout")), 5000));
              await Promise.race([authPromise, authTimeout]);
              
              // SAFETY DELAY: Wait for auth state to propagate locally
              await new Promise(resolve => setTimeout(resolve, 500));
          } catch (authError) {
              console.warn("Anonymous auth failed or timed out, proceeding without auth (might fail if rules require it):", authError);
          }
      }

      // Luôn đảm bảo World Doc tồn tại
      const worldRef = doc(this.db!, "auro_worlds", normalizedId);
      
      // Use try-catch for the initial write to handle offline/latency gracefully
      try {
          // Timeout race for initial write to avoid hanging if completely offline without cache
          const writePromise = setDoc(worldRef, { 
              lastAccess: Date.now(),
              visited: true 
          }, { merge: true });
          
          const timeoutPromise = new Promise((_, reject) => setTimeout(() => reject(new Error("Write timeout")), 2500));
          
          await Promise.race([writePromise, timeoutPromise]);
      } catch (writeErr) {
          console.warn("Initial write failed or timed out (Offline mode?):", writeErr);
      }

      return { normalizedId, message: `Đã kết nối World: ${normalizedId}` };
    } catch (error: any) {
      console.error("Connect Error:", error);
      throw new Error(error.message || "Lỗi kết nối Firebase");
    }
  }

  async syncUserProfileToWorld(userId: string, profile: UserProfile): Promise<void> {
      if (!this.currentWorldId || !this.isInitialized) return;
      try {
          const profileCopy = { ...profile };
          if (profileCopy.avatar) profileCopy.avatar = await this.compressBase64(profileCopy.avatar, 300, 0.8);
          
          const safeData = this.sanitizePayload(profileCopy);
          const userRef = doc(this.db!, "auro_worlds", this.currentWorldId, "users", userId);
          await setDoc(userRef, { ...safeData, lastActive: Date.now() }, { merge: true });
      } catch (e) { console.error("Sync User Error", e); }
  }

  async loadWorldCharacters(targetWorldId?: string): Promise<SaveSlot[]> {
      const worldId = targetWorldId || this.currentWorldId;
      if (!worldId || !this.isInitialized) return [];
      
      try {
          // Use a Map to guarantee uniqueness of slots by ID
          const slotMap = new Map<string, SaveSlot>();
          const processedIds = new Set<string>();
          
          // Sets to track ownership and avoid "Ghost Slots"
          const activeUserIds = new Set<string>(); // IDs of users who own a character
          const activeUserNames = new Set<string>(); // Names of users who own a character (Fallback)

          // 1. Load Characters (Explicit World ID)
          const charsRef = collection(this.db!, "auro_worlds", worldId, "characters");
          
          // Add timeout fallback for getDocs if offline
          // Reduced timeout to 5000ms to fail faster and use cache/empty list
          let charSnapshot;
          try {
              const fetchPromise = getDocs(charsRef);
              const timeoutPromise = new Promise((_, reject) => setTimeout(() => reject(new Error("Timeout")), 5000));
              charSnapshot = await Promise.race([fetchPromise, timeoutPromise]) as any;
          } catch (e) {
              console.warn("Character load timed out or failed (Offline?), attempting to use what is available or empty.");
              return [];
          }
          
          if (charSnapshot) {
              charSnapshot.forEach((doc: any) => {
                  if (processedIds.has(doc.id)) return; // Strict skip if ID already handled (shouldn't happen in single snapshot but safe)
                  
                  const data = doc.data();
                  if (data && data.char) { 
                      slotMap.set(doc.id, {
                          id: doc.id,
                          charName: data.char.name || 'Unknown',
                          charAvatar: data.char.avatar || '',
                          userName: data.user?.name || 'Unknown',
                          lastPlayed: data.updatedAt || Date.now(),
                          level: data.char.relationshipScore ? Math.floor(data.char.relationshipScore/100)+1 : 1
                      });
                      processedIds.add(doc.id);
                      
                      // TRACK OWNERSHIP
                      if (data.creatorId) activeUserIds.add(data.creatorId);
                      if (data.ownerId) activeUserIds.add(data.ownerId); // Double check owner
                      if (data.user && data.user.name) activeUserNames.add(data.user.name);
                  }
              });
          }

          // 2. Load Users Fallback (Explicit World ID)
          const usersRef = collection(this.db!, "auro_worlds", worldId, "users");
          let userSnapshot;
          try {
              // Shorter timeout for users since it's secondary data
              const fetchPromise = getDocs(usersRef);
              const timeoutPromise = new Promise((_, reject) => setTimeout(() => reject(new Error("Timeout")), 4000));
              userSnapshot = await Promise.race([fetchPromise, timeoutPromise]) as any;
          } catch (e) {
              userSnapshot = { forEach: () => {} }; // Dummy empty
          }

          if (userSnapshot) {
              userSnapshot.forEach((doc: any) => {
                  // Ensure we don't process the same ID if it was already a character ID (rare but possible collision)
                  if (processedIds.has(doc.id)) return;

                  const userData = doc.data();
                  const userId = doc.id;
                  const userName = userData.name;

                  // DEDUPLICATION LOGIC:
                  // Only add this user slot IF they don't already have a character.
                  // Check 1: ID Match (Strong)
                  // Check 2: Name Match (Weak/Fallback for legacy data)
                  const hasCharById = activeUserIds.has(userId);
                  const hasCharByName = userName && activeUserNames.has(userName);

                  if (!hasCharById && !hasCharByName) {
                      slotMap.set(doc.id, {
                          id: doc.id, 
                          charName: 'Chưa tạo nhân vật', 
                          charAvatar: 'https://api.dicebear.com/7.x/notionists/svg?seed=unknown',
                          userName: userName || 'Người dùng mới',
                          lastPlayed: userData.lastActive || Date.now(),
                          level: 0
                      });
                      processedIds.add(doc.id);
                  }
              });
          }

          // Convert Map to Array and Sort
          return Array.from(slotMap.values()).sort((a, b) => b.lastPlayed - a.lastPlayed);
      } catch (e) {
          console.error("Load World Data Error:", e);
          return [];
      }
  }

  async saveCharacterToWorld(slotId: string, char: Character, user: UserProfile, msgs: Message[], userId?: string): Promise<void> {
      if (!this.currentWorldId || !this.isInitialized) throw new Error("Chưa kết nối Online Mode");
      if (!slotId) throw new Error("Thiếu Slot ID");

      try {
          // COMPRESS CRITICAL DATA - USING HIGH QUALITY SETTINGS
          const compressedChar = await this.compressCharacterData(char);
          const compressedUser = { ...user };
          if (compressedUser.avatar) compressedUser.avatar = await this.compressBase64(compressedUser.avatar, 300, 0.8);

          let safeChar = this.sanitizePayload(compressedChar);
          const safeUser = this.sanitizePayload(compressedUser);
          
          if (safeChar.socialPosts && safeChar.socialPosts.length > 20) {
              safeChar.socialPosts = safeChar.socialPosts.slice(0, 20);
          }

          const compressedMsgs = await this.processMessagesForStorage(msgs);
          const safeMsgs = this.sanitizePayload(compressedMsgs);

          const CHUNK_SIZE = 50;
          const chunks = [];
          for (let i = 0; i < safeMsgs.length; i += CHUNK_SIZE) {
              chunks.push(safeMsgs.slice(i, i + CHUNK_SIZE));
          }

          // Use current Auth UID if userId is not provided, fallback to 'anonymous'
          const finalCreatorId = userId || this.currentUser?.uid || 'anonymous';

          const charRef = doc(this.db!, "auro_worlds", this.currentWorldId, "characters", slotId);
          await setDoc(charRef, {
              char: safeChar,
              user: safeUser,
              updatedAt: Date.now(),
              ownerId: this.currentUser?.uid || 'anonymous',
              creatorId: finalCreatorId, // STORE LINKED USER ID HERE
              totalChunks: chunks.length,
              messageCount: safeMsgs.length
          });

          const chunkWrites = chunks.map((chunk, index) => {
              const chunkRef = doc(this.db!, "auro_worlds", this.currentWorldId!, "characters", slotId, "message_chunks", index.toString());
              return setDoc(chunkRef, { messages: chunk });
          });

          await Promise.all(chunkWrites);
      } catch (e: any) {
          console.error("Save Error:", e);
          throw new Error("Lỗi lưu Cloud (Data quá lớn?): " + e.message);
      }
  }

  async loadCharacterDetail(slotId: string): Promise<{char: Character, user: UserProfile, msgs: Message[]} | null> {
      if (!this.currentWorldId || !this.isInitialized) return null;
      try {
          const charRef = doc(this.db!, "auro_worlds", this.currentWorldId, "characters", slotId);
          const charSnap = await getDoc(charRef);
          
          if (!charSnap.exists()) {
             return null;
          }

          const data = charSnap.data();
          let allMessages: Message[] = [];
          const totalChunks = data.totalChunks || 0;

          if (totalChunks > 0) {
              const chunkPromises = [];
              for(let i=0; i<totalChunks; i++) {
                  const chunkRef = doc(this.db!, "auro_worlds", this.currentWorldId!, "characters", slotId, "message_chunks", i.toString());
                  chunkPromises.push(getDoc(chunkRef));
              }
              const chunkSnaps = await Promise.all(chunkPromises);
              chunkSnaps.forEach(snap => {
                  if (snap.exists()) {
                      const chunkData = snap.data();
                      if (chunkData.messages) allMessages = allMessages.concat(chunkData.messages);
                  }
              });
          }
          
          const loadedChar = data.char || {};
          if (!loadedChar.world) loadedChar.world = { ...DEFAULT_WORLD_CONTEXT };
          if (!loadedChar.inventory) loadedChar.inventory = [];
          if (!loadedChar.relations) loadedChar.relations = [];

          return { char: loadedChar as Character, user: data.user as UserProfile, msgs: allMessages };
      } catch (e) { 
          console.error("Load Detail Error", e);
          return null; 
      }
  }

  private async processMessagesForStorage(messages: Message[]): Promise<Message[]> {
      const recentMsgs = messages.slice(-200);
      return await Promise.all(recentMsgs.map(async (msg) => {
          let newImage = msg.image;
          // Only compress message images if they are huge, but maintain visibility
          if (newImage && newImage.length > 200000) newImage = await this.compressBase64(newImage, 600, 0.7);
          return { ...msg, image: newImage };
      }));
  }

  async testConnection(value: string): Promise<string> {
      if (!this.currentWorldId || !this.isInitialized) throw new Error("Chưa kết nối");
      try {
          const debugRef = doc(this.db!, "auro_worlds", this.currentWorldId, "_debug", "connection_test");
          await setDoc(debugRef, {
              value: value,
              updatedAt: Date.now(),
              tester: this.currentUser?.uid || 'anonymous'
          });
          const snap = await getDoc(debugRef);
          if (snap.exists()) return snap.data().value;
          return "Không đọc được dữ liệu";
      } catch (e: any) {
          throw new Error("Lỗi test: " + e.message);
      }
  }

  async debugReadUsers(worldId: string): Promise<string> {
      if (!this.isInitialized) return "Firebase not init";
      try {
          const usersRef = collection(this.db!, "auro_worlds", worldId, "users");
          const snap = await getDocs(usersRef);
          let result = `PATH: auro_worlds/${worldId}/users\n`;
          result += `SIZE: ${snap.size}\n----------------\n`;
          if (snap.size === 0) result += "EMPTY";
          else snap.forEach(doc => { result += `[ID: ${doc.id}] ${JSON.stringify(doc.data(), null, 2)}\n\n`; });
          return result;
      } catch (e: any) {
          return `ERROR: ${e.message}`;
      }
  }

  // --- NEW: AURO CHARACTER REGISTRY LOGIC (STRICT SEPARATION) ---
  
  async publishCharacterCard(character: Character): Promise<string> {
      // 1. Init Registry Connection
      this.initRegistry();
      if (!this.registryDb) throw new Error("Registry Disconnected");

      try {
          // 2. Clone Public Data (Strict Filtering)
          // NO: inventory, relations, chat history, private keys, user data
          // YES: name, desc, role, context, avatar
          
          // Ensure High Quality Avatar
          const hqAvatar = await this.compressBase64(character.avatar, 1500, 0.95);

          const token = Math.random().toString(36).substr(2, 9) + Date.now().toString(36);
          
          const publicEntry = {
              character_public_id: token,
              name: character.name,
              short_description: (character.description || "").substring(0, 300), // Limit length
              role: character.status || 'Wanderer',
              world_context: "Auro World", // Generic context or derived
              avatar_url: hqAvatar,
              created_at: Date.now(),
              version: "1.0"
          };

          const safePayload = this.sanitizePayload(publicEntry);
          
          // 3. Write to Registry DB (auro-card-public-library)
          // Collection: 'registry_entries'
          const cardRef = doc(this.registryDb, "registry_entries", token);
          await setDoc(cardRef, safePayload);
          
          console.log(`Published to Registry: ${token}`);
          return token;
      } catch (e: any) {
          console.error("Publish Registry Error:", e);
          throw new Error("Lỗi khi đăng ký nhân vật vào Thư viện Công khai");
      }
  }

  async getPublicCard(token: string): Promise<AuroCardData | null> {
      // 1. Init Registry
      this.initRegistry();
      if (!this.registryDb) throw new Error("Registry Disconnected");

      try {
          // 2. Fetch from Registry DB
          const cardRef = doc(this.registryDb, "registry_entries", token);
          const snap = await getDoc(cardRef);
          
          if (snap.exists()) {
              const data = snap.data();
              
              // 3. Construct "Fresh" Character for UI Preview
              // We reconstruct a partial Character object so SetupScreen/CardView can display it.
              // This object represents a "Level 1" fresh clone.
              const freshCharStub: Character = {
                  name: data.name,
                  description: data.short_description, // Use short desc as main desc for now
                  openingMessage: `*${data.name} đã được triệu hồi từ thư viện*`, // Generic opening
                  avatar: data.avatar_url,
                  relationshipScore: 0,
                  maxScore: 100,
                  status: data.role,
                  hearts: 5,
                  money: 1000,
                  inventory: [], // Empty
                  properties: [], // Empty
                  transactions: [],
                  socialPosts: [],
                  notifications: [],
                  mood: 'Hạnh phúc',
                  behavior: { jealousy: 2, possessiveness: 2, initiative: 4, lying: 1, sarcasm: 1, romantic: 3, stoic: 3 },
                  diary: [],
                  relations: [], // Empty
                  world: { ...DEFAULT_WORLD_CONTEXT }
              };

              // Return mapped structure compatible with existing UI
              return {
                  publicId: data.character_public_id,
                  name: data.name,
                  avatar: data.avatar_url,
                  role: data.role,
                  shortDesc: data.short_description,
                  context: data.world_context,
                  createdAt: data.created_at,
                  fullCharacterData: freshCharStub // This is the "Fresh Instance"
              };
          }
          return null;
      } catch (e) {
          console.error("Get Registry Card Error:", e);
          return null;
      }
  }
}
