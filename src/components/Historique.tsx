import { useState } from 'react';
import { argent, carte, champ, exporterCSV, jourISO, nb } from './commun';

export default function Historique({ ventes }: any) {
  const [debut, setDebut] = useState(jourISO().slice(0, 8) + '01');
  const [fin, setFin] = useState(jourISO());
  const [recherche, setRecherche] = useState('');

  const liste = ventes.filter((v: any) => {
    const j = jourISO(v.timestamp);
    return j >= debut && j <= fin && String(v.produitNom).toLowerCase().includes(recherche.toLowerCase());
  });
  const total = liste.reduce((a: number, v: any) => a + Number(v.total), 0);
  const unites = liste.reduce((a: number, v: any) => a + Number(v.quantite), 0);

  return (
    <div className={carte}>
      <h2 className="text-sm uppercase tracking-wider text-slate-400 mb-4">Historique des ventes</h2>
      <div className="flex flex-wrap gap-3 mb-4 items-end">
        <label className="text-xs text-slate-400">Du<br /><input type="date" value={debut} onChange={e => setDebut(e.target.value)} className={champ} /></label>
        <label className="text-xs text-slate-400">Au<br /><input type="date" value={fin} onChange={e => setFin(e.target.value)} className={champ} /></label>
        <input placeholder="Rechercher un produit..." value={recherche} onChange={e => setRecherche(e.target.value)} className={`${champ} flex-1`} />
        <button onClick={() => exporterCSV('ventes', [
          ['Date', 'Heure', 'Produit', 'Quantité', 'Prix unitaire', 'Total'],
          ...liste.map((v: any) => [v.date, v.heure, v.produitNom, v.quantite, v.prixUnitaire, v.total]),
        ])} className="bg-cyan-500 text-slate-900 font-bold px-4 py-2 rounded">Exporter (Excel)</button>
      </div>
      <p className="text-slate-300 mb-3">{liste.length} vente(s) · {nb(unites)} article(s) · <b className="text-green-400">{argent(total)}</b></p>
      <div className="max-h-[30rem] overflow-auto">
        <table className="w-full text-sm">
          <thead className="text-slate-400 text-left">
            <tr><th className="p-2">Date</th><th>Heure</th><th>Produit</th><th>Qté</th><th>Prix</th><th>Total</th></tr>
          </thead>
          <tbody>
            {liste.map((v: any) => (
              <tr key={v.id} className="border-t border-slate-800">
                <td className="p-2">{v.date}</td><td>{v.heure}</td><td>{v.produitNom}</td>
                <td>{v.quantite}</td><td>{nb(v.prixUnitaire)}</td><td>{nb(v.total)}</td>
              </tr>
            ))}
          </tbody>
        </table>
        {liste.length === 0 && <p className="text-slate-500 italic text-center py-4">Aucune vente sur cette période.</p>}
      </div>
    </div>
  );
}
