import { ExternalLink } from 'lucide-react';

export function Footer() {
  return (
    <footer className="mt-8 border-t border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D131F]">
      <div className="max-w-[1440px] mx-auto px-3 sm:px-6 py-5 flex flex-col gap-3 md:flex-row md:items-center md:justify-between text-xs text-slate-600 dark:text-slate-400">
        <div className="space-y-1 max-w-2xl">
          <p className="font-medium text-slate-800 dark:text-slate-200">
            SPARC Lab — Outil pédagogique et exploratoire 100 % côté client (zéro serveur, zéro cookie, zéro traceur).
          </p>
          <p className="leading-relaxed">
            Recherche exploratoire indépendante hors académie (Valentin Richaud, travail assisté par IA, non relu par les pairs, pré-enregistré sur GitHub sans horodatage externe ni DOI). Aucune revendication de résultat établi ; la loi μ₂D non filtrée reste exclue à 19,3 σ par Cassini (Note V45).
          </p>
        </div>

        <nav
          aria-label="Liens de référence du projet"
          className="flex flex-wrap items-center gap-x-5 gap-y-2 shrink-0"
        >
          <a
            href="https://github.com/azertylm/vcg-theory"
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1 font-medium text-blue-700 dark:text-cyan-400 hover:underline underline-offset-2 py-1"
          >
            <span>Dépôt vcg-theory</span>
            <ExternalLink className="w-3.5 h-3.5" />
          </a>
          <a
            href="https://azertylm.github.io/VCG-l-enqu-te/"
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1 font-medium text-blue-700 dark:text-cyan-400 hover:underline underline-offset-2 py-1"
          >
            <span>Journal des Preuves (V37–V45)</span>
            <ExternalLink className="w-3.5 h-3.5" />
          </a>
          <a
            href="https://vcg-vide-coh-rence-gravitationnelle.ai.studio/"
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1 font-medium text-blue-700 dark:text-cyan-400 hover:underline underline-offset-2 py-1"
          >
            <span>Simulateur VCG</span>
            <ExternalLink className="w-3.5 h-3.5" />
          </a>
        </nav>
      </div>
    </footer>
  );
}
