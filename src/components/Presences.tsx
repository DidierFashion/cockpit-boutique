import { useState } from 'react';
import { bilanPresences, carte, champ, jourISO } from './commun';

export default function Presences({ employes, pointages }: any) {
  const [mois, setMois] = useState(jourISO().slice(0, 7));
  const bilan = bilanPresences(employes, pointages, mois + '-01', mois + '-31');

  return (
    <div className={carte}>
      <div className="flex flex-wrap justify-between gap-3 mb-4">
        <h2 className="text-sm uppercase tracking-wider text-slate-400">Présences, absences et retards</h2>
        <input type="month" value={mois} onChange={e => setMois(e.target.value)} className={champ} />
      </div>
      <table className="w-full text-sm">
        <thead className="text-slate-400 text-left">
          <tr><th className="p-2">Employé</th><th>Présences</th><th>Absences</th><th>Retards</th></tr>
        </thead>
        <tbody>
          {bilan.map(l => (
            <tr key={l.id} className="border-t border-slate-800">
              <td className="p-2">{l.nom} <span className="text-slate-500">— {l.poste}</span></td>
              <td className="text-green-400 font-bold">{l.presences}</td>
              <td className="text-red-400 font-bold">{l.absences}</td>
              <td className="text-orange-400 font-bold">{l.retards}</td>
            </tr>
          ))}
        </tbody>
      </table>
      <p className="text-xs text-slate-500 mt-3">Absence : jour où au moins un collègue a pointé, mais pas cet employé. Les jours de repos ne sont pas déduits.</p>
    </div>
  );
}
