
import React from 'react';
import { Branch } from '../types';

interface BranchListProps {
  branches: Branch[];
  currentBranchId: string;
  onSwitchBranch: (branchId: string) => void;
  onClose: () => void;
}

const BranchList: React.FC<BranchListProps> = ({ branches, currentBranchId, onSwitchBranch, onClose }) => {
  // Safe handling: Ensure 'main' exists in display list even if missing in data
  const safeBranches = branches ? [...branches] : [];
  if (!safeBranches.find(b => b.id === 'main')) {
      safeBranches.push({ id: 'main', name: 'Nhánh chính (Gốc)', createdAt: 0 });
  }

  // Sort branches: Main first, then by creation date descending
  const sortedBranches = safeBranches.sort((a, b) => {
    if (a.id === 'main') return -1;
    if (b.id === 'main') return 1;
    return b.createdAt - a.createdAt;
  });

  return (
    <div className="absolute top-16 right-4 z-50 w-72 animate-in zoom-in-95 duration-200">
       <div className="bg-white/95 backdrop-blur-xl rounded-2xl shadow-2xl border border-white/50 p-4 ring-1 ring-slate-100">
           <div className="flex justify-between items-center mb-3 pb-2 border-b border-slate-100">
               <h3 className="text-xs font-black uppercase text-slate-600 tracking-widest"><i className="fa-solid fa-code-branch mr-1 text-indigo-500"></i> Dòng thời gian</h3>
               <button onClick={onClose} className="text-slate-400 hover:text-slate-600 w-6 h-6 flex items-center justify-center rounded-full hover:bg-slate-100 transition-colors"><i className="fa-solid fa-xmark"></i></button>
           </div>
           
           <div className="space-y-2 max-h-72 overflow-y-auto custom-scrollbar">
               {sortedBranches.map(branch => {
                   const isActive = branch.id === currentBranchId;
                   const isMain = branch.id === 'main';
                   
                   return (
                       <button 
                         key={branch.id}
                         onClick={() => { onSwitchBranch(branch.id); onClose(); }}
                         className={`w-full text-left p-3 rounded-xl border transition-all flex flex-col gap-0.5 relative overflow-hidden group ${isActive ? 'bg-indigo-50 border-indigo-200 shadow-sm' : 'bg-transparent border-transparent hover:bg-slate-50 hover:border-slate-100'}`}
                       >
                           {isActive && <div className="absolute left-0 top-0 bottom-0 w-1 bg-indigo-500 rounded-l-xl"></div>}
                           
                           <div className="flex justify-between items-center pl-2">
                               <div className="flex items-center gap-2 overflow-hidden">
                                   <i className={`text-[10px] ${isMain ? 'fa-solid fa-star text-amber-400' : 'fa-solid fa-code-branch text-slate-300'}`}></i>
                                   <span className={`text-[11px] font-bold truncate ${isActive ? 'text-indigo-700' : 'text-slate-700'}`}>
                                       {isMain ? 'Main Timeline' : branch.name}
                                   </span>
                               </div>
                               {isActive && <i className="fa-solid fa-check text-indigo-500 text-xs shrink-0"></i>}
                           </div>
                           
                           <div className="flex justify-between items-center pl-6 mt-0.5">
                               <span className="text-[9px] text-slate-400 italic">
                                   {isMain ? 'Mạch truyện gốc' : `${new Date(branch.createdAt).toLocaleTimeString([], {hour:'2-digit', minute:'2-digit'})}`}
                               </span>
                               {!isMain && branch.parentId && (
                                   <span className="text-[8px] bg-slate-100 text-slate-400 px-1.5 rounded uppercase tracking-wider">
                                       Rẽ nhánh
                                   </span>
                               )}
                           </div>
                       </button>
                   );
               })}
           </div>
           
           <div className="mt-3 pt-2 border-t border-slate-50 text-center">
               <p className="text-[8px] text-slate-400 italic">Bấm icon <i className="fa-solid fa-code-branch mx-0.5"></i> ở tin nhắn để rẽ nhánh mới.</p>
           </div>
       </div>
    </div>
  );
};

export default BranchList;
