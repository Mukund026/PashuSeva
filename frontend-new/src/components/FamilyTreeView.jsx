import React from 'react';
import { useNavigate } from 'react-router-dom';
import { AlertTriangle, GitBranch } from 'lucide-react';

function TreeNodeCard({ node, roleLabel, highlight = false, onOpen }) {
  if (!node) {
    return (
      <div className="border border-dashed border-stone-300 bg-stone-50 rounded-xl p-3 text-center">
        <div className="text-[11px] font-semibold uppercase tracking-wide text-slate-400">{roleLabel}</div>
        <div className="text-xs text-slate-400 mt-1">Unknown / Not Recorded</div>
      </div>
    );
  }

  return (
    <button
      type="button"
      onClick={() => onOpen(node._id)}
      className={`text-left w-full rounded-xl p-3 border transition cursor-pointer ${
        highlight
          ? 'bg-emerald-700 text-white border-emerald-800 shadow-sm'
          : 'bg-white hover:bg-emerald-50 border-stone-200 text-slate-900'
      }`}
    >
      <div className={`text-[11px] font-bold uppercase tracking-wide ${highlight ? 'text-emerald-200' : 'text-emerald-700'}`}>
        {roleLabel}
      </div>
      <div className="font-bold text-sm mt-0.5 truncate">
        {node.name ? `${node.name} (${node.animalCode})` : node.animalCode}
      </div>
      <div className={`text-xs mt-0.5 ${highlight ? 'text-emerald-100' : 'text-slate-500'}`}>
        {node.species} • {node.breed} • {node.gender}
      </div>
      {node.ageInfo?.label && (
        <div className={`text-[11px] mt-1 ${highlight ? 'text-emerald-200' : 'text-slate-500'}`}>
          Age: {node.ageInfo.label}
        </div>
      )}
    </button>
  );
}

export default function FamilyTreeView({ familyTree }) {
  const navigate = useNavigate();

  if (!familyTree) {
    return <div className="text-sm text-slate-500">Family tree unavailable.</div>;
  }

  const { subject, mother, father, grandparents, siblings = [], offspring = [], closeKinshipWarning } = familyTree;

  const hasAnyGrandparent =
    grandparents?.maternalGrandmother ||
    grandparents?.maternalGrandfather ||
    grandparents?.paternalGrandmother ||
    grandparents?.paternalGrandfather;

  function openAnimal(id) {
    if (id && id !== subject?._id) {
      navigate(`/animal/${id}`);
    }
  }

  return (
    <div className="space-y-6">
      {closeKinshipWarning && (
        <div className="flex items-start gap-2.5 bg-amber-50 border border-amber-300 rounded-xl p-3.5 text-sm text-amber-900">
          <AlertTriangle className="w-5 h-5 text-amber-700 shrink-0 mt-0.5" />
          <div>
            <div className="font-bold">Close Kinship Notice</div>
            <p className="text-xs mt-0.5">
              Parents share a known ancestor. Consider selecting an unrelated mate for future breeding to maintain herd vigor.
            </p>
          </div>
        </div>
      )}

      {hasAnyGrandparent && (
        <div>
          <div className="text-xs font-bold uppercase tracking-wider text-slate-500 mb-2">Grandparents</div>
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
            <TreeNodeCard node={grandparents.maternalGrandmother} roleLabel="Maternal Grandmother" onOpen={openAnimal} />
            <TreeNodeCard node={grandparents.maternalGrandfather} roleLabel="Maternal Grandfather" onOpen={openAnimal} />
            <TreeNodeCard node={grandparents.paternalGrandmother} roleLabel="Paternal Grandmother" onOpen={openAnimal} />
            <TreeNodeCard node={grandparents.paternalGrandfather} roleLabel="Paternal Grandfather" onOpen={openAnimal} />
          </div>
        </div>
      )}

      <div>
        <div className="text-xs font-bold uppercase tracking-wider text-slate-500 mb-2">Parents</div>
        <div className="grid sm:grid-cols-2 gap-3">
          <TreeNodeCard node={mother} roleLabel="Mother (Dam)" onOpen={openAnimal} />
          <TreeNodeCard node={father} roleLabel="Father (Sire)" onOpen={openAnimal} />
        </div>
      </div>

      <div className="flex flex-col items-center">
        <div className="h-5 w-0.5 bg-emerald-300" />
        <div className="w-full max-w-sm">
          <TreeNodeCard node={subject} roleLabel="Selected Animal" highlight onOpen={openAnimal} />
        </div>
      </div>

      <div className="grid md:grid-cols-2 gap-5 pt-2 border-t border-stone-200">
        <div>
          <div className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-slate-500 mb-2">
            <GitBranch className="w-4 h-4 text-emerald-700" />
            <span>Siblings ({siblings.length})</span>
          </div>
          {siblings.length === 0 ? (
            <p className="text-xs text-slate-500">No known siblings recorded.</p>
          ) : (
            <div className="grid gap-2.5">
              {siblings.map((s) => (
                <TreeNodeCard key={s._id} node={s} roleLabel="Sibling" onOpen={openAnimal} />
              ))}
            </div>
          )}
        </div>

        <div>
          <div className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-slate-500 mb-2">
            <GitBranch className="w-4 h-4 text-emerald-700" />
            <span>Offspring ({offspring.length})</span>
          </div>
          {offspring.length === 0 ? (
            <p className="text-xs text-slate-500">No offspring recorded yet.</p>
          ) : (
            <div className="grid gap-2.5">
              {offspring.map((o) => (
                <TreeNodeCard key={o._id} node={o} roleLabel="Offspring" onOpen={openAnimal} />
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
