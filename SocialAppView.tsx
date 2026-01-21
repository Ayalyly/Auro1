
import React, { useState, useEffect, useRef } from 'react';
import { Character, Relation, SocialPost, SocialComment, UserProfile, Notification, Message, ShopNPC } from '../types';
import { GeminiService } from '../services/geminiService';

interface SocialAppViewProps {
  character: Character;
  user: UserProfile;
  onClose: () => void;
  onUpdateCharacter: (newChar: Character) => void;
  messages: Message[];
  t: (key: string) => string;
}

const LikeButton = ({ likes, onClick }: { likes: number, onClick: () => void }) => {
    const [popped, setPopped] = useState(false);
    const handleClick = () => { setPopped(true); onClick(); setTimeout(() => setPopped(false), 500); };
    return (
        <button onClick={handleClick} className="flex items-center gap-2 text-[11px] font-bold text-rose-500 hover:bg-rose-50 px-2 py-1 rounded-full transition-all active:scale-95 group">
            <i className={`fa-solid fa-heart transition-transform ${popped ? 'scale-150 text-rose-600' : ''}`}></i>
            <span>{likes}</span>
        </button>
    );
};

const SocialAppView: React.FC<SocialAppViewProps> = ({ character, user, onClose, onUpdateCharacter, messages, t }) => {
  const [activeTab, setActiveTab] = useState<'feed' | 'notifs' | 'profile'>('feed');
  const [newPostContent, setNewPostContent] = useState('');
  const [commentInput, setCommentInput] = useState<Record<string, string>>({});
  const [isGenerating, setIsGenerating] = useState(false);
  const geminiRef = useRef(new GeminiService());

  // Sort posts by timestamp desc
  const posts = [...(character.socialPosts || [])].sort((a, b) => b.timestamp - a.timestamp);
  const notifications = [...(character.notifications || [])].sort((a, b) => b.timestamp - a.timestamp);
  const unreadCount = notifications.filter(n => !n.isRead).length;

  const handlePost = async () => {
      if (!newPostContent.trim()) return;
      const newPost: SocialPost = {
          id: 'post-' + Date.now(),
          authorId: 'USER',
          authorName: user.name,
          avatar: user.avatar,
          content: newPostContent,
          likes: 0,
          comments: [],
          timestamp: Date.now()
      };

      const updatedPosts = [newPost, ...character.socialPosts];
      const updatedChar = { ...character, socialPosts: updatedPosts };
      onUpdateCharacter(updatedChar);
      setNewPostContent('');
      
      // Trigger AI Reactions
      setIsGenerating(true);
      try {
          const relations = character.relations || [];
          const shopNPCs = character.world?.shopNPCs || [];
          const reactions = await geminiRef.current.generateUserPostReactions(newPostContent, user, character, relations, shopNPCs, messages);
          
          if (reactions.length > 0) {
               const newComments: SocialComment[] = reactions.map((r: any) => ({
                   id: 'cmt-' + Math.random().toString(36).substr(2, 9),
                   authorName: r.authorName,
                   avatar: relations.find(rel => rel.name === r.authorName)?.avatar || shopNPCs.find(n => n.name === r.authorName)?.avatar || character.avatar,
                   content: r.content,
                   timestamp: Date.now(),
                   isUser: false
               }));
               
               const postWithComments = { ...newPost, comments: newComments, likes: newPost.likes + Math.floor(Math.random() * 5) };
               const finalPosts = [postWithComments, ...character.socialPosts];
               
               // Create Notifications
               const newNotifs: Notification[] = newComments.map(c => ({
                   id: 'notif-' + Math.random(),
                   type: 'COMMENT',
                   actorName: c.authorName,
                   actorAvatar: c.avatar,
                   content: `đã bình luận về bài viết của bạn: "${c.content.substring(0, 30)}..."`,
                   timestamp: Date.now(),
                   isRead: false
               }));

               onUpdateCharacter({ 
                   ...character, 
                   socialPosts: finalPosts, 
                   notifications: [...newNotifs, ...character.notifications] 
               });
          }
      } catch (e) { console.error(e); } finally { setIsGenerating(false); }
  };

  const handleLike = (postId: string) => {
      const updatedPosts = posts.map(p => p.id === postId ? { ...p, likes: p.likes + 1 } : p);
      onUpdateCharacter({ ...character, socialPosts: updatedPosts });
  };

  const handleComment = (postId: string) => {
      const text = commentInput[postId];
      if (!text || !text.trim()) return;

      const newComment: SocialComment = {
          id: 'cmt-' + Date.now(),
          authorName: user.name,
          avatar: user.avatar,
          content: text,
          timestamp: Date.now(),
          isUser: true
      };

      const updatedPosts = posts.map(p => {
          if (p.id === postId) {
              return { ...p, comments: [...p.comments, newComment] };
          }
          return p;
      });

      onUpdateCharacter({ ...character, socialPosts: updatedPosts });
      setCommentInput({ ...commentInput, [postId]: '' });

      // Trigger AI Reply to Comment (Optional Logic)
  };

  const markAllRead = () => {
      const updatedNotifs = notifications.map(n => ({ ...n, isRead: true }));
      onUpdateCharacter({ ...character, notifications: updatedNotifs });
  };

  return (
    <div className="h-full flex flex-col bg-slate-50 relative overflow-hidden">
        {/* Header */}
        <div className="bg-white border-b border-slate-200 p-4 sticky top-0 z-10 flex justify-between items-center shadow-sm">
            <h2 className="text-lg font-black text-transparent bg-clip-text bg-gradient-to-r from-blue-500 to-indigo-600 italic tracking-tighter">
                <i className="fa-solid fa-globe mr-2"></i>{t('social.title')}
            </h2>
            <button onClick={onClose} className="w-8 h-8 rounded-full bg-slate-100 text-slate-400 hover:text-rose-500 transition-colors flex items-center justify-center"><i className="fa-solid fa-xmark"></i></button>
        </div>

        {/* Content */}
        <div className="flex-1 overflow-y-auto custom-scrollbar">
            {activeTab === 'feed' && (
                <div className="p-4 space-y-6">
                    {/* Post Creator */}
                    <div className="bg-white p-4 rounded-3xl border border-slate-100 shadow-sm">
                        <div className="flex gap-3 mb-3">
                            <img src={user.avatar} className="w-10 h-10 rounded-full object-cover border border-slate-200" />
                            <textarea 
                                className="flex-1 bg-slate-50 rounded-2xl p-3 text-xs outline-none focus:ring-2 focus:ring-blue-100 resize-none h-20"
                                placeholder={t('social.placeholder')}
                                value={newPostContent}
                                onChange={e => setNewPostContent(e.target.value)}
                            />
                        </div>
                        <div className="flex justify-between items-center">
                             <button className="text-slate-400 hover:text-blue-500 transition-colors text-xs flex items-center gap-1 font-bold uppercase"><i className="fa-solid fa-image"></i> {t('social.btn.photo')}</button>
                             <button 
                                onClick={handlePost} 
                                disabled={!newPostContent.trim() || isGenerating}
                                className="px-6 py-2 bg-blue-500 text-white rounded-full text-[10px] font-black uppercase tracking-widest shadow-lg shadow-blue-200 hover:shadow-xl active:scale-95 transition-all disabled:opacity-50"
                             >
                                 {isGenerating ? <i className="fa-solid fa-circle-notch fa-spin"></i> : t('social.btn.post')}
                             </button>
                        </div>
                    </div>

                    {/* Feed */}
                    {posts.length === 0 && <div className="text-center py-10 text-slate-400 italic text-xs">Chưa có bài viết nào.</div>}
                    {posts.map(post => (
                        <div key={post.id} className="bg-white rounded-3xl border border-slate-100 shadow-sm overflow-hidden animate-in slide-in-from-bottom-4">
                            <div className="p-4 flex items-center gap-3">
                                <img src={post.avatar} className="w-10 h-10 rounded-full object-cover border border-slate-100" />
                                <div>
                                    <h4 className="font-black text-slate-800 text-xs">{post.authorName}</h4>
                                    <p className="text-[9px] text-slate-400">{new Date(post.timestamp).toLocaleString()}</p>
                                </div>
                            </div>
                            <div className="px-4 pb-2">
                                <p className="text-xs text-slate-700 leading-relaxed whitespace-pre-wrap">{post.content}</p>
                            </div>
                            {post.image && (
                                <div className="mt-2">
                                    <img src={post.image} className="w-full h-auto object-cover max-h-80" />
                                </div>
                            )}
                            <div className="p-4 border-t border-slate-50 mt-2">
                                <div className="flex items-center justify-between mb-4">
                                    <LikeButton likes={post.likes} onClick={() => handleLike(post.id)} />
                                    <button className="text-[10px] font-bold text-slate-400 hover:text-blue-500"><i className="fa-regular fa-comment mr-1"></i> {post.comments.length} {t('social.reply')}</button>
                                </div>
                                
                                {/* Comments */}
                                <div className="space-y-3 bg-slate-50/50 p-3 rounded-2xl">
                                    {post.comments.map(cmt => (
                                        <div key={cmt.id} className="flex gap-2 items-start">
                                            <img src={cmt.avatar} className="w-6 h-6 rounded-full object-cover mt-1" />
                                            <div className="bg-white p-2 rounded-xl rounded-tl-none border border-slate-100 shadow-sm flex-1">
                                                <p className="text-[10px] font-black text-slate-700">{cmt.authorName}</p>
                                                <p className="text-[10px] text-slate-600">{cmt.content}</p>
                                            </div>
                                        </div>
                                    ))}
                                    <div className="flex gap-2 items-center mt-2">
                                        <img src={user.avatar} className="w-6 h-6 rounded-full object-cover" />
                                        <div className="flex-1 relative">
                                            <input 
                                                className="w-full bg-white border border-slate-200 rounded-full px-3 py-2 text-[10px] outline-none focus:border-blue-300"
                                                placeholder={t('social.comment_ph')}
                                                value={commentInput[post.id] || ''}
                                                onChange={e => setCommentInput({ ...commentInput, [post.id]: e.target.value })}
                                                onKeyDown={e => e.key === 'Enter' && handleComment(post.id)}
                                            />
                                            <button onClick={() => handleComment(post.id)} className="absolute right-1 top-1 w-6 h-6 bg-blue-500 text-white rounded-full flex items-center justify-center hover:bg-blue-600">
                                                <i className="fa-solid fa-paper-plane text-[8px]"></i>
                                            </button>
                                        </div>
                                    </div>
                                </div>
                            </div>
                        </div>
                    ))}
                </div>
            )}

            {activeTab === 'notifs' && (
                <div className="p-4 space-y-2">
                    <div className="flex justify-between items-center mb-2">
                        <h3 className="font-black text-slate-700 uppercase text-xs">Thông báo</h3>
                        <button onClick={markAllRead} className="text-[9px] font-bold text-blue-500 hover:underline">Đánh dấu đã đọc</button>
                    </div>
                    {notifications.length === 0 && <div className="text-center py-10 text-slate-400 italic text-xs">Không có thông báo mới.</div>}
                    {notifications.map(notif => (
                        <div key={notif.id} className={`p-3 rounded-2xl flex gap-3 items-center border ${notif.isRead ? 'bg-white border-slate-100' : 'bg-blue-50 border-blue-100'}`}>
                            <div className="relative">
                                <img src={notif.actorAvatar} className="w-10 h-10 rounded-full object-cover border border-white shadow-sm" />
                                <div className="absolute -bottom-1 -right-1 w-5 h-5 bg-blue-500 rounded-full text-white flex items-center justify-center text-[8px] border-2 border-white">
                                    <i className={`fa-solid ${notif.type === 'LIKE' ? 'fa-heart' : 'fa-comment'}`}></i>
                                </div>
                            </div>
                            <div className="flex-1">
                                <p className="text-[10px] text-slate-700">
                                    <span className="font-black">{notif.actorName}</span> {notif.content}
                                </p>
                                <p className="text-[9px] text-slate-400 mt-0.5">{new Date(notif.timestamp).toLocaleString()}</p>
                            </div>
                        </div>
                    ))}
                </div>
            )}
        </div>

        {/* Bottom Nav */}
        <div className="bg-white border-t border-slate-200 p-2 flex justify-around items-center">
            <button onClick={() => setActiveTab('feed')} className={`flex flex-col items-center gap-1 p-2 w-16 rounded-xl transition-all ${activeTab === 'feed' ? 'text-blue-600 bg-blue-50' : 'text-slate-400 hover:text-slate-600'}`}>
                <i className="fa-solid fa-house text-lg"></i>
            </button>
            <button onClick={() => setActiveTab('notifs')} className={`flex flex-col items-center gap-1 p-2 w-16 rounded-xl transition-all relative ${activeTab === 'notifs' ? 'text-blue-600 bg-blue-50' : 'text-slate-400 hover:text-slate-600'}`}>
                <i className="fa-solid fa-bell text-lg"></i>
                {unreadCount > 0 && <span className="absolute top-1 right-3 w-2.5 h-2.5 bg-rose-500 rounded-full border-2 border-white"></span>}
            </button>
            <button onClick={() => setActiveTab('profile')} className={`flex flex-col items-center gap-1 p-2 w-16 rounded-xl transition-all ${activeTab === 'profile' ? 'text-blue-600 bg-blue-50' : 'text-slate-400 hover:text-slate-600'}`}>
                <i className="fa-solid fa-user text-lg"></i>
            </button>
        </div>
    </div>
  );
};

export default SocialAppView;
