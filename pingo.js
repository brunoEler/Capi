// O Pingo: um SVG so, com todas as caras dentro. O CSS mostra a cara do data-humor.
// Humores: rico, feliz, tranquilo, preocupado, apertado, seco, dormindo
// Reacoes (classe por um instante): r-ganho, r-gasto, r-cocega, r-tchau
let nPingo = 0;
function pingoSVG(humor = 'feliz', extra = '') {
  const c = 'pg' + ++nPingo;
  return `<svg class="pingo ${extra}" data-humor="${humor}" viewBox="0 0 120 146" aria-hidden="true">
<defs>
  <clipPath id="${c}"><path d="M60 5C67 27 105 53 105 90A45 45 0 0 1 15 90C15 53 53 27 60 5Z"/></clipPath>
  <linearGradient id="${c}g" x1="0" y1="0" x2=".7" y2="1"><stop offset="0" stop-color="#FFE266"/><stop offset="1" stop-color="#FFC21F"/></linearGradient>
</defs>
<g class="p-pes" fill="none" stroke="#E79A0B" stroke-width="8" stroke-linecap="round"><path d="M46 130v9h-5M74 130v9h5"/></g>
<g class="p-corpo">
  <g fill="none" stroke="#F2AC14" stroke-width="9" stroke-linecap="round">
    <path class="p-braco e" d="M20 98Q7 100 5 88"/><path class="p-braco d" d="M100 98Q113 100 115 88"/>
  </g>
  <g clip-path="url(#${c})">
    <path fill="url(#${c}g)" d="M0 0h120v146H0z"/>
    <path fill="#F2AC14" opacity=".75" d="M105 40C112 100 84 128 30 124L40 150H130V40Z"/>
    <path fill="#FFF3B0" d="M53 32C41 45 29 58 26 74C24 82 32 83 34 76C38 62 48 52 57 39C61 32 57 27 53 32Z"/>
  </g>
  <g class="p-rosto">
    <g fill="#FF7A62" opacity=".75"><ellipse cx="30" cy="97" rx="7" ry="4.5"/><ellipse cx="90" cy="97" rx="7" ry="4.5"/></g>
    <g class="o-aberto p-olhos"><g fill="#3A2205"><ellipse cx="43" cy="84" rx="6.5" ry="8.5"/><ellipse cx="77" cy="84" rx="6.5" ry="8.5"/></g><g fill="#fff"><circle cx="45.5" cy="80.5" r="2.6"/><circle cx="79.5" cy="80.5" r="2.6"/></g></g>
    <path class="o-riso traco" d="M35 86Q43 74 51 86M69 86Q77 74 85 86"/>
    <path class="o-fechado traco" d="M35 83Q43 91 51 83M69 83Q77 91 85 83"/>
    <path class="o-aperta traco" d="M37 77L49 84L37 91M83 77L71 84L83 91"/>
    <g class="o-estrela" fill="#fff" stroke="#3A2205" stroke-width="2.5" stroke-linejoin="round"><path id="${c}e" d="M43 73l3.3 7 7.7 1-5.6 5.3 1.4 7.6-6.8-3.7-6.8 3.7 1.4-7.6L32 81l7.7-1z"/><path d="M77 73l3.3 7 7.7 1-5.6 5.3 1.4 7.6-6.8-3.7-6.8 3.7 1.4-7.6L66 81l7.7-1z"/></g>
    <g class="o-oculos"><path fill="#0B2E31" d="M25 74H95V80Q95 95 80 95Q67 95 64 82H56Q53 95 40 95Q25 95 25 80Z"/><path stroke="#fff" stroke-width="3" stroke-linecap="round" opacity=".55" d="M34 80l-3 7M73 80l-3 7"/></g>
    <path class="s-preocupa traco" d="M34 71L48 65M86 71L72 65"/>
    <path class="b-aberta" fill="#7A2413" d="M47 99H73Q72 116 60 116Q48 116 47 99Z"/><path class="b-aberta" fill="#FF7A62" d="M52 112Q60 104 68 112Q65 116 60 116Q55 116 52 112Z"/>
    <path class="b-riso traco" d="M49 100Q60 112 71 100"/>
    <path class="b-reta traco" d="M50 105Q57 101 62 105T71 104"/>
    <path class="b-triste traco" d="M50 110Q60 98 70 110"/>
    <ellipse class="b-o" cx="60" cy="107" rx="5.5" ry="7" fill="#7A2413"/>
    <path class="p-suor" fill="#8FE9F2" d="M97 58C99 64 104 67 104 72A7 7 0 0 1 90 72C90 67 95 64 97 58Z"/>
  </g>
  <g class="p-boia" fill="none" stroke-linecap="round"><path stroke="#C94431" stroke-width="17" d="M9 109A52 20 0 0 0 111 109"/><path stroke="#FF6B57" stroke-width="16" d="M9 105A52 20 0 0 0 111 105"/><path stroke="#fff" stroke-width="16" stroke-linecap="butt" d="M25 118.500A52 20 0 0 0 42 123.500M78 123.500A52 20 0 0 0 95 118.500"/><path stroke="#fff" stroke-width="3" opacity=".6" d="M10 101A52 20 0 0 0 24 113"/></g>
</g>
<g class="p-zzz" fill="#fff" font-family="Rubik,sans-serif" font-weight="800"><text x="94" y="42" font-size="15">z</text><text x="104" y="27" font-size="20">Z</text></g>
</svg>`;
}
const marca = '<span class="marca" role="img" aria-label="Pingo"><span aria-hidden="true">p<i>ı</i>ngo</span></span>';
if (typeof module !== 'undefined') module.exports = { pingoSVG };
