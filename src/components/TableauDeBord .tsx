import { useEffect, useState } from 'react';
import { collection, onSnapshot } from 'firebase/firestore';
import { db } from '../firebase';
import { argent, bilanPresences, jourISO, nb } from './commun';

const STYLE = `
@keyframes monte { from { opacity: 0; transform: translateY(18px) } to { opacity: 1; transform: none } }
@keyframes pousse { from { width: 0 } }
.tb-carte { animation: monte .6s ease backwards; transition: transform .25s, box-shadow .25s }
.tb-carte:hover { transform: translateY(-4px); box-shadow: 0 10px 28px rgba(0,180,220,.22) }
.tb-barre { animation: pousse 1s ease }
@media (prefers-reduced-motion: reduce) { .tb-carte, .tb-barre { animation: none } }
`;

// Chiffre qui monte progressivement jusqu'à sa valeur
function Compteur({ valeur, format = nb }: { valeur: number; format?: (n: number) => string }) {
  const [n, setN] = useState(0);
  useEffect(() => {
    const debut = performance.now();
    let image = requestAnimationFrame(function pas(t) {
      const a = Math.min(1, (t - debut) / 900);
      setN(a < 1 ? Math.round(valeur * (1 - (1 - a) ** 3)) : valeur);
      if (a < 1) image = requestAnimationFrame(pas);
    });
    return () => cancelAnimationFrame(image);
  }, [valeur]);
  return <>{format(n)}</>;
}

function Barres({ titre, lignes, couleur, vide }: { titre: string; lignes: [string, number, string][]; couleur: string; vide: string }) {
  const max = Math.max(1, ...lignes.map(l => l[1]));
  return (
    <div className="tb-carte bg-slate-900 border border-slate-800 rounded-xl p-5">
      <h3 className="text-xs uppercase tracking-wider text-slate-400 mb-3">{titre}</h3>
      {lignes.length === 0 && <p className="text-sm text-slate-500 italic">{vide}</p>}
      <div className="space-y-3 max-h-72 overflow-y-auto">
        {lignes.map(([nom, v, texte], i) => (
          <div key={nom + i}>
            <div className="flex justify-between text-sm mb-1"><span className="text-white">{nom}</span><span className="text-slate-400">{texte}</span></div>
            <div className="h-2 bg-slate-800 rounded-full"><div className={`tb-barre h-2 rounded-full ${couleur}`} style={{ width: `${Math.max(3, v / max * 100)}%` }} /></div>
          </div>
        ))}
      </div>
    </div>
  );
}

export default function TableauDeBord({ produits, ventes, depenses, employes, pointages }: any) {
  const [inventaire, setInventaire] = useState<any>(null);
  useEffect(() => onSnapshot(
    collection(db, 'inventaires'),
    (s) => setInventaire(s.docs.map(d => d.data() as any).sort((a, b) => b.timestamp - a.timestamp)[0] || null),
    (error) => console.error('Lecture des inventaires refusée :', error),
  ), []);

  const auj = jourISO();
  const mois = auj.slice(0, 8) + '01';
  const depuis = (liste: any[], debut: string) => liste.filter(x => x.timestamp && jourISO(x.timestamp) >= debut);
  const somme = (liste: any[], c: string) => liste.reduce((a, x) => a + Number(x[c]), 0);
  const presences = bilanPresences(employes, pointages, auj, auj);
  const total = (c: 'presences' | 'retards' | 'absences') => presences.reduce((a, l) => a + l[c], 0);
  const faible = produits.filter((p: any) => Number(p.quantite) < 5).sort((a: any, b: any) => a.quantite - b.quantite);

  const ventesMois = somme(depuis(ventes, mois), 'total');
  const top: Record<string, number> = {};
  depuis(ventes, mois).forEach(v => { top[v.produitNom] = (top[v.produitNom] || 0) + Number(v.quantite); });
  const meilleurs = Object.entries(top).sort((a, b) => b[1] - a[1]).slice(0, 5)
    .map(([n, q]) => [n, q, `${q} vendu(s)`] as [string, number, string]);
  const ecarts = (inventaire?.lignes || []).filter((l: any) => l.ecart).sort((a: any, b: any) => Math.abs(b.ecart) - Math.abs(a.ecart))
    .map((l: any) => [l.nom, Math.abs(l.ecart), `${l.ecart > 0 ? '+' : ''}${l.ecart} · ${argent(l.valeur)}`] as [string, number, string]);

  const cartes: [string, string, number, ((n: number) => string) | undefined, string][] = [
    ['💵', 'Ventes du jour', somme(depuis(ventes, auj), 'total'), argent, 'text-green-400'],
    ['💸', 'Dépenses du jour', somme(depuis(depenses, auj), 'montant'), argent, 'text-red-400'],
    ['📈', 'Ventes du mois', ventesMois, argent, 'text-green-400'],
    ['⚖️', 'Ventes − dépenses (mois)', ventesMois - somme(depuis(depenses, mois), 'montant'), argent, 'text-cyan-400'],
    ['📦', 'Valeur du stock', produits.reduce((a: number, p: any) => a + Number(p.prix) * Number(p.quantite), 0), argent, 'text-cyan-400'],
    ['⚠️', 'Stock faible (< 5)', faible.length, undefined, 'text-orange-400'],
    ['✅', "Présents aujourd'hui", total('presences'), undefined, 'text-green-400'],
    ['⏰', "Retards aujourd'hui", total('retards'), undefined, 'text-orange-400'],
    ['🚫', "Absents aujourd'hui", total('absences'), undefined, 'text-red-400'],
  ];

  return (
    <>
      <style>{STYLE}</style>
      <div className="grid grid-cols-2 lg:grid-cols-3 gap-4 mb-6">
        {cartes.map(([icone, titre, valeur, format, couleur], i) => (
          <div key={titre} style={{ animationDelay: `${i * 0.07}s` }}
            className="tb-carte bg-gradient-to-br from-slate-800 to-slate-900 border border-slate-700 rounded-xl p-5">
            <p className="text-xs text-slate-400 uppercase tracking-wider">{icone} {titre}</p>
            <p className={`text-3xl font-bold mt-2 ${couleur}`}><Compteur valeur={valeur} format={format} /></p>
          </div>
        ))}
      </div>
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4 mb-6">
        <Barres titre="🏆 Meilleures ventes du mois" lignes={meilleurs} couleur="bg-green-500" vide="Aucune vente ce mois-ci." />
        <Barres titre="⚠️ À réapprovisionner" couleur="bg-orange-500" vide="Aucun stock faible."
          lignes={faible.map((p: any) => [p.nom, Number(p.quantite), `${p.quantite} en stock`])} />
        <Barres titre={`🔍 Écarts ${inventaire ? 'du ' + inventaire.date : "d'inventaire"}`} lignes={ecarts} couleur="bg-red-500"
          vide={inventaire ? 'Aucun écart au dernier inventaire.' : "Faites un premier comptage dans l'onglet Inventaire."} />
      </div>
    </>
  );
}
