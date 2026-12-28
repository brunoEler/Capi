// Roda antes do primeiro desenho. A imagem de abertura do iPhone usa a tela inteira, mas a pagina comeca abaixo
// da barra do relogio: aqui a linha d'agua e posta no mesmo ponto fisico, para nao pular.
(() => {
  const app = navigator.standalone === true, H = Math.max(screen.width, screen.height);
  let topo = 0;
  if (app) { try { topo = +localStorage.getItem('capi:topo'); } catch {} topo ||= { 956: 62, 912: 68, 874: 62, 932: 59, 852: 59, 926: 47, 844: 47, 896: 48, 812: 50, 736: 20, 667: 20 }[H] || 47; }
  document.documentElement.style.setProperty('--meio', (app ? H / 2 - topo : innerHeight / 2) + 'px');
  // Guarda a medida real deste aparelho para as proximas aberturas.
  if (app) addEventListener('load', () => setTimeout(() => { const t = H - innerHeight; if (t > 15 && t < 90) try { localStorage.setItem('capi:topo', t); } catch {} }, 1500));
})();
