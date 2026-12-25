import { useEffect, useState } from 'react';
import { collection, doc, increment, onSnapshot, writeBatch } from 'firebase/firestore';
import { db } from '../firebase';
import { argent, carte, champ, exporterCSV, jourISO, nb } from './commun';

const vide = { produitId: '', quantite: '', prix: '' };
const titre = 'text-sm uppercase tracking-wider text-slate-400 mb-4';

export default function Approvisionnement({ produits, ventes, appros, ouvrirInventaire }: any) {
  const [date, setDate] = useState(jourISO());
  const [fournisseur, setFournisseur] = useState('');
  const [lignes, setLignes] = useState([vide]);
  const [mois, setMois] = useState(jourISO().slice(0, 7));
  const [inventaires, setInventaires] = useState<any[]>([]);
  const [message, setMessage] = useState('');

  useEffect(() => onSnapshot(
    collection(db, 'inventaires'),
    (s) => setInventaires(s.docs.map(d => d.data() as any).sort((a, b) => b.timestamp - a.timestamp)),
    (error) => console.error('Lecture des inventaires refusée :', error),
  ), []);

  // Un achat daté d'avant le dernier comptage est déjà compris dans ce comptage
  const dateMin = inventaires[0] ? jourISO(inventaires[0].timestamp) : undefined;
  const produit = (id: string) => produits.find((p: any) => p.id === id);
  const changer = (i: number, maj: object) => setLignes(lignes.map((l, n) => n === i ? { ...l, ...maj } : l));
  const total = lignes.reduce((a, l) => a + Number(l.quantite) * Number(l.prix), 0);
  const valides = lignes.filter(l => produit(l.produitId) && Number.isInteger(Number(l.quantite)) && Number(l.quantite) > 0 && Number(l.prix) >= 0);
  const pret = valides.length === lignes.length && !!date && date <= jourISO() && (!dateMin || date >= dateMin);

  const envoyer = (lot: ReturnType<typeof writeBatch>) => lot.commit().catch((error) => {
    console.error(error);
    alert('Refusé par la base de données (vérifiez les règles Firebase).');
  });

  const enregistrer = () => {
    const quand = date === jourISO() ? new Date() : new Date(date + 'T12:00:00');
    const lot = writeBatch(db);
    lignes.forEach(l => {
      const p = produit(l.produitId);
      const q = Number(l.quantite), prix = Number(l.prix);
      lot.set(doc(collection(db, 'approvisionnements')), {
        produitId: p.id, produitNom: p.nom, fournisseur: fournisseur.trim(),
        quantite: q, prixAchat: prix, total: q * prix,
        date: quand.toLocaleDateString('fr-FR'),
        heure: quand.toLocaleTimeString('fr-FR').substring(0, 5),
        timestamp: quand.getTime(),
      });
      lot.update(doc(db, 'produits', p.id), { quantite: increment(q), prixAchat: prix });
    });
    envoyer(lot);
    setLignes([vide]);
    setFournisseur('');
    setMessage('✅ Approvisionnement enregistré.');
    setTimeout(() => setMessage(''), 4000);
  };

  const annuler = (a: any) => {
    const p = produits.find((x: any) => x.nom === a.produitNom);
    if (p && Number(p.quantite) < a.quantite) { alert('Impossible : une partie de ce stock a déjà été vendue.'); return; }
    if (!confirm(`Annuler l'achat de ${a.quantite} ${a.produitNom} ?`)) return;
    const lot = writeBatch(db);
    lot.delete(doc(db, 'approvisionnements', a.id));
    if (p) lot.update(doc(db, 'produits', p.id), { quantite: increment(-a.quantite) });
    envoyer(lot);
  };

  // Mouvements du mois : on repart du stock actuel pour retrouver le stock initial
  const dansMois = (x: any) => jourISO(x.timestamp).slice(0, 7) === mois;
  const apres = (x: any) => jourISO(x.timestamp).slice(0, 7) > mois;
  const somme = (liste: any[], nom: string, garder: (x: any) => boolean) =>
    liste.filter(x => x.produitNom === nom && garder(x)).reduce((a, x) => a + Number(x.quantite), 0);
  const comptages = inventaires.filter(dansMois);
  const mouvements = produits.map((p: any) => {
    const appro = somme(appros, p.nom, dansMois), vente = somme(ventes, p.nom, dansMois);
    const final = Number(p.quantite) - somme(appros, p.nom, apres) + somme(ventes, p.nom, apres);
    const comptes = comptages.map(i => i.lignes.find((l: any) => l.produitId === p.id)).filter((l: any) => l && l.ecart !== null);
    const ecart: number | null = comptes.length ? comptes.reduce((a: number, l: any) => a + l.ecart, 0) : null;
    // un écart corrigé par un comptage ne doit pas fausser le stock initial
    return { id: p.id, nom: p.nom, initial: final - appro + vente - (ecart || 0), appro, vente, final, ecart };
  }).sort((a: any, b: any) => Math.abs(b.ecart || 0) - Math.abs(a.ecart || 0) || (b.appro + b.vente) - (a.appro + a.vente));

  const historique = appros.filter(dansMois);
  const couleur = (n: number | null) => !n ? 'text-slate-300' : n < 0 ? 'text-red-400 font-bold' : 'text-orange-400 font-bold';

  return (
    <>
      <div className={carte}>
        <h2 className={titre}>1. Fournisseur et date</h2>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3 mb-6">
          <label className="text-xs text-slate-400">Fournisseur
            <input value={fournisseur} onChange={e => setFournisseur(e.target.value)} placeholder="Nom du fournisseur" className={`${champ} w-full mt-1`} />
          </label>
          <label className="text-xs text-slate-400">Date de l'achat
            <input type="date" value={date} min={dateMin} max={jourISO()} onChange={e => setDate(e.target.value)} className={`${champ} w-full mt-1`} />
          </label>
        </div>

        <h2 className={titre}>2. Produits achetés</h2>
        {lignes.map((l, i) => {
          const p = produit(l.produitId);
          return (
            <div key={i} className="grid grid-cols-2 md:grid-cols-6 gap-3 mb-3 items-center">
              <select value={l.produitId} onChange={e => changer(i, { produitId: e.target.value, prix: String(produit(e.target.value)?.prixAchat ?? '') })} className={`${champ} col-span-2`}>
                <option value="">— Choisir un produit —</option>
                {[...produits].sort((a: any, b: any) => a.nom.localeCompare(b.nom)).map((x: any) => <option key={x.id} value={x.id}>{x.nom}</option>)}
              </select>
              <input type="number" min="1" step="1" placeholder="Quantité" value={l.quantite} onChange={e => changer(i, { quantite: e.target.value })} className={champ} />
              <input type="number" min="0" placeholder="Prix d'achat" value={l.prix} onChange={e => changer(i, { prix: e.target.value })} className={champ} />
              <p className="text-sm text-slate-400">{p ? <>Stock : {p.quantite} → <b className="text-green-400">{Number(p.quantite) + Number(l.quantite)}</b></> : ''}</p>
              <button onClick={() => setLignes(lignes.filter((_, n) => n !== i))} disabled={lignes.length === 1} className="text-red-400 disabled:text-slate-700">Retirer</button>
            </div>
          );
        })}
        <button onClick={() => setLignes([...lignes, vide])} className={`${champ} text-sm mb-6`}>+ Ajouter un produit</button>

        <h2 className={titre}>3. Valider</h2>
        <div className="flex flex-wrap items-center gap-4">
          <p className="text-2xl font-bold text-cyan-400">Total : {argent(total)}</p>
          <button onClick={enregistrer} disabled={!pret} className="bg-green-500 disabled:bg-slate-700 disabled:text-slate-500 text-slate-900 font-bold px-6 py-3 rounded">Enregistrer l'approvisionnement</button>
          <span className="text-green-400">{message}</span>
        </div>
      </div>

      <div className={carte}>
        <div className="flex flex-wrap justify-between gap-3 mb-3">
          <h2 className={titre}>Stock et écarts du mois</h2>
          <input type="month" value={mois} onChange={e => setMois(e.target.value)} className={champ} />
        </div>
        {!comptages.length && (
          <p className="bg-orange-500/10 border border-orange-500/30 text-orange-400 rounded-lg p-3 mb-3 text-sm">
            Pas de comptage ce mois-ci, donc les écarts sont inconnus. <button onClick={ouvrirInventaire} className="underline font-bold">Faire l'inventaire</button>
          </p>
        )}
        <div className="overflow-auto max-h-96">
          <table className="w-full text-sm">
            <thead className="text-slate-400 text-left">
              <tr><th className="p-2">Produit</th><th>Stock initial</th><th>Approvisionnement</th><th>Vente</th><th>Écart</th><th>Stock final</th></tr>
            </thead>
            <tbody>
              {mouvements.map((l: any) => (
                <tr key={l.id} className="border-t border-slate-800">
                  <td className="p-2">{l.nom}</td><td>{l.initial}</td><td className="text-green-400">+{l.appro}</td><td>−{l.vente}</td>
                  <td className={couleur(l.ecart)}>{l.ecart === null ? 'non compté' : l.ecart > 0 ? `+${l.ecart}` : l.ecart}</td><td className="font-bold">{l.final}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      <div className={carte}>
        <div className="flex flex-wrap justify-between gap-3 mb-3">
          <h2 className={titre}>Historique des achats du mois — {argent(historique.reduce((a: number, x: any) => a + Number(x.total), 0))}</h2>
          <button onClick={() => exporterCSV('approvisionnements', [
            ['Date', 'Fournisseur', 'Produit', 'Quantité', "Prix d'achat", 'Total'],
            ...historique.map((a: any) => [a.date, a.fournisseur || '', a.produitNom, a.quantite, a.prixAchat, a.total]),
          ])} className={`${champ} text-sm`}>Exporter (Excel)</button>
        </div>
        {historique.length === 0 && <p className="text-slate-500 italic text-sm">Aucun achat enregistré ce mois-ci.</p>}
        <div className="overflow-auto max-h-96">
          <table className="w-full text-sm">
            <tbody>
              {historique.map((a: any) => (
                <tr key={a.id} className="border-t border-slate-800">
                  <td className="p-2">{a.date}</td><td>{a.fournisseur || '—'}</td><td>{a.produitNom}</td><td>×{nb(a.quantite)}</td><td>{argent(a.total)}</td>
                  <td>{(!dateMin || a.timestamp > inventaires[0].timestamp) && <button onClick={() => annuler(a)} className="text-red-400">Annuler</button>}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </>
  );
}
