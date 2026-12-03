// Efeitos de scroll. Com "reduzir movimento" ligado, tudo vira fade simples.
import { gsap } from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { SplitText } from 'gsap/SplitText';
import Lenis from 'lenis';

gsap.registerPlugin(ScrollTrigger, SplitText);
if (import.meta.env.DEV) window.__ST = ScrollTrigger;

// "Reduzir movimento" do aparelho (ou ?calmo na URL, pra testar essa versão).
export const reduzido = window.matchMedia('(prefers-reduced-motion: reduce)').matches
  || new URLSearchParams(window.location.search).has('calmo');

const TEMAS = {
  noite: '#1C0812',
  estrada: '#170A16',
  bar: '#240716',
  vinho: '#2E0B1C',
  carmim: '#3B0D1E',
  'carmim-forte': '#5A0F22',
  ameixa: '#2A1240',
  rosa: '#3A1430',
  mar: '#0D2D52',
  perola: '#1C0812',
};

const $$ = (sel, raiz = document) => [...raiz.querySelectorAll(sel)];

// Quebrar frases em palavras precisa da página visível: escondida, o SplitText
// perde os espaços entre algumas palavras ("a pena" virava "apena"). Então tudo
// é quebrado antes de esconder a história, e os efeitos só reaproveitam.
const POR_LETRA = { type: 'words,chars', charsClass: 'letra', mask: 'words' };
const POR_PALAVRA = { type: 'words', wordsClass: 'palavra' };
function dividir(el, opcoes) {
  if (!el.__dividido) el.__dividido = opcoes === POR_PALAVRA ? emPalavras(el) : SplitText.create(el, opcoes);
  return el.__dividido;
}
// Frases em palavras, feito à mão: cada palavra num bloco e o espaço entre elas
// preservado como texto de verdade (o SplitText às vezes engolia um espaço).
function emPalavras(el) {
  const texto = el.textContent.replace(/\s+/g, ' ').trim();
  el.setAttribute('aria-label', texto);
  const words = [];
  el.replaceChildren(...texto.split(' ').flatMap((p, i) => {
    const w = document.createElement('span');
    w.className = 'palavra';
    w.setAttribute('aria-hidden', 'true');
    w.style.cssText = 'position:relative;display:inline-block';
    w.textContent = p;
    words.push(w);
    return i ? [document.createTextNode(' '), w] : [w];
  }));
  return { words };
}
function dividirTudo() {
  if (reduzido) return;
  $$('[data-split]').forEach((el) => dividir(el, POR_LETRA));
  $$('[data-respiro-frase], [data-celular-explode]').forEach((el) => dividir(el, POR_PALAVRA));
  // Mede as palavras agora, com a página visível. Escondida, o GSAP tira cada uma
  // do lugar pra medir e devolve antes da próxima, pulando o espaço entre elas.
  gsap.set($$('.palavra, .letra'), { x: 0 });
}

// Pra quem só precisa "aparecer quando chega na tela": um observador leve do
// navegador, em vez de um gatilho de rolagem que precisa ser recalculado.
const vistos = new Map();
let olho = null;
function aoVer(el, cb, folga = '0px 0px -14% 0px') {
  if (!el) return;
  const chave = folga;
  if (!vistos.has(chave)) {
    vistos.set(chave, new IntersectionObserver((entradas, obs) => {
      entradas.forEach((e) => {
        if (!e.isIntersecting) return;
        obs.unobserve(e.target);
        const f = e.target.__aoVer; e.target.__aoVer = null;
        f && f();
      });
    }, { rootMargin: folga }));
  }
  olho = vistos.get(chave);
  const antes = el.__aoVer;
  el.__aoVer = antes ? () => { antes(); cb(); } : cb;
  olho.observe(el);
}

let lenis = null;

export function iniciarRolagem() {
  ScrollTrigger.config({ ignoreMobileResize: true });
  if (reduzido) return null;
  lenis = new Lenis({ autoRaf: false, lerp: 0.1, smoothWheel: true });
  lenis.on('scroll', ScrollTrigger.update);
  gsap.ticker.add((t) => lenis.raf(t * 1000));
  gsap.ticker.lagSmoothing(0);
  return lenis;
}

// Leva a página até y (instantâneo), com ou sem a rolagem suave ligada.
export function irPara(y, suave = false) {
  // A altura da página muda quando as telas presas são montadas: atualiza antes de ir.
  if (lenis) { lenis.resize(); lenis.scrollTo(y, { immediate: !suave, force: true, duration: 1.6 }); }
  else window.scrollTo({ top: y, behavior: suave ? 'smooth' : 'auto' });
}

// Avisa quando ela chega no fim da história (pra liberar o índice de capítulos).
export function aoChegarNoFim(cb) {
  const fim = document.querySelector('.final');
  if (fim) ScrollTrigger.create({ trigger: fim, start: 'top 80%', once: true, onEnter: cb });
}

export function pararRolagem() {
  const y = window.scrollY;
  if (lenis) lenis.stop();
  return y;
}
export function voltarRolagem(y) {
  if (lenis) lenis.start();
  if (typeof y === 'number' && Math.abs(window.scrollY - y) > 1) {
    if (lenis) lenis.scrollTo(y, { immediate: true, force: true });
    else window.scrollTo(0, y);
  }
}

/* ---------- abertura (o único momento que anima sozinho) ---------- */
export function animarAbertura() {
  const nome = document.querySelector('[data-split-hero]');
  const subs = $$('[data-hero-sub]');
  if (!nome) return;
  if (reduzido) {
    gsap.from([nome, ...subs], { opacity: 0, duration: 0.15 });
    return;
  }
  const split = SplitText.create(nome, { type: 'chars', charsClass: 'letra' });
  // Se a abertura não é a primeira tela, o nome se monta quando ela chega nele.
  const primeira = document.querySelector('main > section') === nome.closest('section');
  gsap.timeline(primeira ? { delay: 0.2 } : { scrollTrigger: { trigger: nome, start: 'top 80%' } })
    .from(split.chars, { yPercent: 60, opacity: 0, rotate: 6, duration: 1.1, ease: 'expo.out', stagger: 0.07 })
    .from(subs, { opacity: 0, y: 8, duration: 0.3, ease: 'power2.out', stagger: 0.1 }, '-=0.4');

  // Faróis desfocados: só se mexem com a rolagem (sem loop infinito).
  $$('[data-bokeh] i').forEach((b, i) => {
    const r = (n) => ((Math.sin(i * 12.9898 + n) * 43758.5453) % 1 + 1) % 1;
    gsap.set(b, { left: `${r(1) * 100}%`, top: `${10 + r(2) * 80}%`, scale: 0.4 + r(3) * 1.4, opacity: 0.15 + r(4) * 0.45 });
    gsap.to(b, { yPercent: -120 - r(5) * 260, ease: 'none',
      scrollTrigger: { trigger: '.abertura', start: 'top top', end: 'bottom top', scrub: true } });
  });
}

/* ---------- utilidades ---------- */
function aparecer(alvos, extra = {}) {
  return reduzido
    ? { opacity: 0, duration: 0.15, ...extra.reduzido }
    : { opacity: 0, y: 16, duration: 0.6, ease: 'power3.out', ...extra.normal };
}

function titulos() {
  $$('[data-split]').forEach((el) => {
    if (reduzido) {
      gsap.from(el, { opacity: 0, duration: 0.15, scrollTrigger: { trigger: el, start: 'top 85%' } });
      return;
    }
    const split = dividir(el, POR_LETRA);
    gsap.set(split.chars, { yPercent: 110 });
    aoVer(el, () => gsap.to(split.chars, { yPercent: 0, duration: 0.9, ease: 'expo.out', stagger: 0.025 }));
  });
}

function textos() {
  $$('[data-revela-texto], .cap-rotulo, .cap-data').forEach((el) => {
    const { opacity, y = 0, ...resto } = aparecer(el);
    gsap.set(el, { opacity, y });
    aoVer(el, () => gsap.to(el, { opacity: 1, y: 0, ...resto }), '0px 0px -10% 0px');
  });
}

function fotos() {
  $$('[data-revela-foto]').forEach((m, i) => {
    const img = m.querySelector('img, video');
    if (reduzido) {
      gsap.from(m, { opacity: 0, duration: 0.15, scrollTrigger: { trigger: m, start: 'top 85%' } });
      return;
    }
    gsap.fromTo(m, { clipPath: 'inset(18% 10% 18% 10% round 4px)' }, {
      clipPath: 'inset(0% 0% 0% 0% round 4px)', ease: 'none',
      scrollTrigger: { trigger: m, start: 'top 95%', end: 'top 35%', scrub: 0.6 },
    });
    // A foto "pousa" girando de leve até ficar reta.
    gsap.fromTo(m.parentElement, { rotate: i % 2 ? 4 : -4, y: 40 }, {
      rotate: 0, y: 0, ease: 'none',
      scrollTrigger: { trigger: m, start: 'top 100%', end: 'top 40%', scrub: 0.6 },
    });
    if (img) {
      gsap.fromTo(img, { scale: 1.25, yPercent: -6 }, {
        scale: 1, yPercent: 6, ease: 'none',
        scrollTrigger: { trigger: m, start: 'top bottom', end: 'bottom top', scrub: 0.6 },
      });
    }
  });
}

// Balões chegam um a um, com "digitando…" antes de cada.
function conversas() {
  $$('[data-conversa]').forEach((c) => {
    const msgs = $$('.msg', c);
    if (!msgs.length || c.closest('[data-celular], [data-telinha]')) return;
    if (reduzido) {
      gsap.from(msgs, { opacity: 0, duration: 0.15, scrollTrigger: { trigger: c, start: 'top 85%' } });
      return;
    }
    // Cada balão chega do lado de quem mandou.
    msgs.forEach((m) => {
      const ela = m.classList.contains('msg--ela');
      gsap.set(m, { opacity: 0, y: 14, x: ela ? -24 : 24, scale: 0.9, transformOrigin: ela ? '0% 100%' : '100% 100%' });
    });
    aoVer(c, () => {
        const tl = gsap.timeline();
        msgs.forEach((m, i) => {
          const dig = digitando(m);
          tl.add(() => { dig.style.top = `${m.offsetTop}px`; c.append(dig); }, i ? '+=0.05' : 0)
            .fromTo(dig, { opacity: 0 }, { opacity: 1, duration: 0.15 })
            .to(dig, { opacity: 0, duration: 0.1, delay: Math.min(0.55, 0.2 + m.textContent.length * 0.006), onComplete: () => dig.remove() })
            .to(m, { opacity: 1, y: 0, x: 0, scale: 1, duration: 0.35, ease: 'power3.out' });
        });
    }, '0px 0px -18% 0px');
  });
}

function digitando(msg) {
  const d = document.createElement('div');
  d.className = 'digitando digitando--flutua ' + (msg.classList.contains('msg--ela') ? 'digitando--ela' : 'digitando--ele');
  d.setAttribute('aria-hidden', 'true');
  d.innerHTML = '<i></i><i></i><i></i>';
  return d;
}

/* ---------- momentos ---------- */

function memoria() {
  $$('[data-memoria]').forEach((el) => {
    if (reduzido) return;
    gsap.fromTo(el, { filter: 'blur(10px)', opacity: 0.25 }, {
      filter: 'blur(0px)', opacity: 1, ease: 'none',
      scrollTrigger: { trigger: el, start: 'top 90%', end: 'top 45%', scrub: true },
    });
  });
}

function story() {
  $$('[data-story]').forEach((bloco) => {
    const img = bloco.querySelector('[data-story-img]');
    if (reduzido) {
      gsap.from(img, { opacity: 0, duration: 0.15, scrollTrigger: { trigger: bloco, start: 'top 80%' } });
      return;
    }
    gsap.fromTo(img, { scale: 0.9, opacity: 0.4 }, {
      scale: 1, opacity: 1, ease: 'none',
      scrollTrigger: { trigger: img, start: 'top 95%', end: 'top 45%', scrub: 0.6 },
    });
  });
}

// Conversas "revividas": o celular fica preso na tela e cada mensagem chega
// com a rolagem, com "digitando…" antes de cada rajada.
function celulares(trilha) {
  $$('[data-celular]').forEach((palco) => {
    const fone = palco.querySelector('.celular');
    const tela = palco.querySelector('[data-celular-tela]');
    const lista = palco.querySelector('[data-celular-lista]');
    const msgs = $$('.msg', lista);
    const data = palco.querySelector('[data-celular-data]');
    const dig = palco.querySelector('[data-celular-digitando]');
    const fecho = palco.querySelector('[data-celular-fecho]');
    const explode = palco.querySelector('[data-celular-explode]');
    if (reduzido || !msgs.length) { palco.classList.add('celular-palco--estatico'); return; }

    // Uma rajada nova começa quando muda quem fala ou quando o horário mudou.
    const rajadas = [];
    msgs.forEach((m, i) => {
      const ant = msgs[i - 1];
      if (!ant || m.classList.contains('msg--ini') || ant.querySelector('.msg__hora')) rajadas.push([]);
      rajadas[rajadas.length - 1].push(m);
    });
    // Quanto a lista precisa subir pra mensagem m caber na tela do celular.
    const subir = (m) => () => -Math.max(0, m.offsetTop + m.offsetHeight + 16 - tela.clientHeight);

    const tl = gsap.timeline();
    gsap.set(dig, { opacity: 0 });
    rajadas.forEach((r) => {
      const ela = r[0].classList.contains('msg--ela');
      // Etiqueta de dia (como no Zap): aparece junto da primeira mensagem daquele dia.
      const dia = r[0].previousElementSibling?.classList.contains('celular__dia') ? r[0].previousElementSibling : null;
      if (dia) { gsap.set(dia, { opacity: 0 }); tl.to(dia, { opacity: 1, duration: 0.2 }); }
      const ancora = document.createElement('div');
      ancora.className = `celular__ancora celular__ancora--${ela ? 'ela' : 'ele'}${r[0].classList.contains('msg--ini') ? ' celular__ancora--ini' : ''}`;
      ancora.setAttribute('aria-hidden', 'true');
      ancora.innerHTML = `<span class="digitando digitando--${ela ? 'ela' : 'ele'}"><i></i><i></i><i></i></span>`;
      r[0].before(ancora);
      const pontos = ancora.firstChild;
      gsap.set(pontos, { opacity: 0 });

      tl.to(lista, { y: subir(r[0]), duration: 0.3, ease: 'power2.out' })
        .to(pontos, { opacity: 1, duration: 0.15 }, '<');
      if (ela) tl.to(data, { opacity: 0, duration: 0.15 }, '<').to(dig, { opacity: 1, duration: 0.15 }, '<');
      tl.to({}, { duration: 0.55 })
        .to(pontos, { opacity: 0, duration: 0.1 });
      if (ela) tl.to(dig, { opacity: 0, duration: 0.1 }, '<').to(data, { opacity: 1, duration: 0.1 }, '<');

      r.forEach((m) => {
        if (explode && m.classList.contains('msg--explode')) {
          // A mensagem toma a tela inteira antes de pousar no celular.
          const palavras = dividir(explode, POR_PALAVRA).words;
          gsap.set(explode, { opacity: 1 });
          tl.to(fone, { opacity: 0.08, scale: 0.94, duration: 0.4 })
            .fromTo(palco, { backgroundColor: 'rgba(122, 16, 41, 0)' }, { backgroundColor: 'rgba(122, 16, 41, 1)', duration: 0.4 }, '<')
            .fromTo(palavras, { opacity: 0, scale: 0.4, yPercent: 30 }, { opacity: 1, scale: 1, yPercent: 0, ease: 'expo.out', stagger: 0.25, duration: 0.6 })
            .to({}, { duration: 1.1 })
            .to(palavras, { opacity: 0, duration: 0.4 })
            .to(fone, { opacity: 1, scale: 1, duration: 0.4 }, '<')
            .to(palco, { backgroundColor: 'rgba(122, 16, 41, 0)', duration: 0.5 }, '<');
        }
        tl.to(lista, { y: subir(m), duration: 0.25, ease: 'power2.out' })
          .fromTo(m, { opacity: 0, y: 12, scale: 0.92, transformOrigin: ela ? '0% 100%' : '100% 100%' },
            { opacity: 1, y: 0, scale: 1, duration: 0.3, ease: 'power3.out' }, '<')
          .to({}, { duration: 0.4 });
      });
    });
    if (fecho) tl.fromTo(fecho, { opacity: 0, y: 10 }, { opacity: 1, y: 0, duration: 0.4 }).to({}, { duration: 1 });
    else tl.to({}, { duration: 0.7 });

    const nivel = palco.dataset.trilha;
    // Na primeira tela presa, uma dica discreta pra ela saber que é só continuar descendo.
    let dica = null;
    if (palco === document.querySelector('[data-celular]') && UI_DICA) {
      dica = document.createElement('p');
      dica.className = 'dica-rolagem';
      dica.setAttribute('aria-hidden', 'true');
      dica.textContent = UI_DICA;
      palco.append(dica);
      gsap.set(dica, { opacity: 0 });
    }
    ScrollTrigger.create({
      animation: tl, trigger: palco, start: 'top top', end: `+=${Math.round(tl.duration() * 20 * (Number(palco.dataset.ritmo) || 1))}%`,
      pin: true, scrub: 0.5, invalidateOnRefresh: true,
      onToggle: (st) => { if (nivel && trilha) trilha.nivel(st.isActive ? nivel : 'normal'); },
      onUpdate: (st) => { if (dica) gsap.to(dica, { opacity: st.progress > 0.002 && st.progress < 0.06 ? 1 : 0, duration: 0.3, overwrite: 'auto' }); },
    });
  });
}

// Tela escura com as linhas da revelação, uma a uma.
function revelacoes() {
  $$('[data-revelacao]').forEach((palco) => {
    const linhas = $$('.revelacao__linha', palco);
    if (reduzido) { palco.classList.add('revelacao--estatica'); return; }
    const tl = gsap.timeline()
      .fromTo(palco, { backgroundColor: 'rgba(8, 3, 6, 0)' }, { backgroundColor: 'rgba(8, 3, 6, 1)', duration: 0.6 })
      .to({}, { duration: 0.6 });
    linhas.forEach((l, i) => {
      if (i) tl.to(linhas[i - 1], { opacity: 0.35, duration: 0.5 });
      tl.fromTo(l, { opacity: 0, y: 14 }, { opacity: 1, y: 0, duration: 0.7, ease: 'power2.out' }, i ? '<' : '>')
        .to({}, { duration: 1.1 });
    });
    tl.to(linhas, { opacity: 0, duration: 0.6 })
      .to(palco, { backgroundColor: 'rgba(8, 3, 6, 0)', duration: 0.6 }, '<');
    ScrollTrigger.create({ animation: tl, trigger: palco, start: 'top top', end: `+=${Math.round(tl.duration() * 36)}%`, pin: true, scrub: 0.8 });
  });
}

// Telas de respiro entre os atos: a frase acende no meio da tela e apaga ao sair.
// A do Ato 3 também troca a trilha.
function respiros(trilha) {
  $$('[data-respiro]').forEach((r) => {
    const frase = r.querySelector('[data-respiro-frase]');
    if (r.dataset.ato === '0') {
      // Primeira tela depois da senha: a frase se monta sozinha e some ao descer.
      const dica = r.querySelector('[data-respiro-dica]');
      if (reduzido) { gsap.from([frase, dica], { opacity: 0, duration: 0.15 }); return; }
      const pal = dividir(frase, POR_PALAVRA).words;
      gsap.timeline({ delay: 0.5 })
        .from(pal, { opacity: 0, yPercent: 40, duration: 0.9, ease: 'expo.out', stagger: 0.18 })
        .from(dica, { opacity: 0, y: 8, duration: 0.3, ease: 'power2.out' }, '+=0.4');
      gsap.timeline({ scrollTrigger: { trigger: r, start: 'top top', end: 'bottom 30%', scrub: true } })
        .to([frase, dica], { opacity: 0, ease: 'none' });
      return;
    }
    if (r.dataset.ato === '3' && trilha) {
      ScrollTrigger.create({ trigger: r, start: 'top 60%', once: true, onEnter: () => trilha.final() });
    }
    if (reduzido) { gsap.from(frase, { opacity: 0, duration: 0.15, scrollTrigger: { trigger: r, start: 'top 70%' } }); return; }
    const palavras = dividir(frase, POR_PALAVRA).words;
    gsap.timeline({ scrollTrigger: { trigger: r, start: 'top 75%', end: 'bottom 25%', scrub: 0.8 } })
      .fromTo(palavras, { opacity: 0, y: 12 }, { opacity: 1, y: 0, duration: 0.5, stagger: 0.12, ease: 'power2.out' })
      .to({}, { duration: 1 })
      .to(frase, { opacity: 0, duration: 0.6 });
  });
}

function beijo(abaixar) {
  $$('[data-beijo]').forEach((palco) => {
    const mascara = palco.querySelector('[data-beijo-mascara]');
    const video = palco.querySelector('video');
    const botao = palco.querySelector('[data-som-video]');
    let soltar = null;
    let visivel = false;

    // Com "reduzir movimento", o vídeo não toca sozinho: ganha os controles nativos.
    if (reduzido) { video.controls = true; botao.hidden = true; }

    // Toca mudo quando visível; pausa fora da tela.
    if (!reduzido) new IntersectionObserver(([e]) => {
      visivel = e.isIntersecting;
      if (!video.src) return;
      if (visivel) video.play().catch(() => {});
      else video.pause();
    }, { threshold: 0.25 }).observe(video);
    video.addEventListener('loadeddata', () => { if (visivel && !reduzido) video.play().catch(() => {}); });
    if (reduzido) {
      video.addEventListener('play', () => { if (!soltar) soltar = abaixar(); });
      video.addEventListener('pause', () => { if (soltar) { soltar(); soltar = null; } });
    }

    botao.addEventListener('click', () => {
      video.muted = !video.muted;
      if (!video.muted) {
        video.currentTime = 0;
        video.play().catch(() => {});
        soltar = abaixar();
      } else if (soltar) { soltar(); soltar = null; }
      botao.replaceChildren(iconeSom(!video.muted));
      const rotulo = video.muted ? 'Ligar o som do vídeo' : 'Desligar o som do vídeo';
      botao.setAttribute('aria-label', rotulo);
      botao.dataset.dica = rotulo;
    });

    if (reduzido) return;
    gsap.timeline({ scrollTrigger: { trigger: palco, start: 'top top', end: '+=140%', pin: true, scrub: 0.6 } })
      .fromTo(mascara, { clipPath: 'circle(14% at 50% 50%)' }, { clipPath: 'circle(75% at 50% 50%)', ease: 'none', duration: 1 })
      .fromTo(video, { scale: 1.3 }, { scale: 1, ease: 'none', duration: 1 }, 0)
      .from(palco.querySelector('.beijo-legenda'), { opacity: 0, y: 10, duration: 0.3 }, 0.8)
      .to({}, { duration: 0.5 });
  });
}

let iconeSom = () => document.createTextNode('');
export function definirIconeSom(fn) { iconeSom = fn; }

function adesivo() {
  $$('[data-adesivo]').forEach((palco) => {
    const c = palco.querySelector('[data-adesivo-circulo]');
    if (reduzido) { gsap.from(c, { opacity: 0, duration: 0.15, scrollTrigger: { trigger: palco, start: 'top 60%' } }); return; }
    gsap.fromTo(c, { scale: 3.2, rotate: -40, opacity: 0 }, {
      scale: 1, rotate: -12, opacity: 1, duration: 0.3, ease: 'power4.in',
      scrollTrigger: { trigger: palco, start: 'top 45%' },
      onComplete: () => gsap.fromTo(palco, { x: -3 }, { x: 0, duration: 0.2, ease: 'power2.out' }),
    });
  });
}

function placar() {
  $$('[data-placar]').forEach((p) => {
    const fitas = $$('[data-placar-fita]', p);
    // O último número de cada fita é o gol real: termina sempre parado nele.
    const fim = (f) => -100 * (f.children.length - 1) / f.children.length;
    if (reduzido) { fitas.forEach((f) => gsap.set(f, { yPercent: fim(f) })); return; }
    fitas.forEach((f) => gsap.set(f, { yPercent: 0 }));
    ScrollTrigger.create({
      trigger: p, start: 'top 75%', once: true,
      onEnter: () => fitas.forEach((f, i) => gsap.to(f, {
        yPercent: fim(f), duration: 1.4 + i * 0.35, ease: 'power3.out',
      })),
    });
  });
}

function lados() {
  $$('[data-lados]').forEach((l) => {
    const [a, b] = $$('[data-lado]', l);
    if (reduzido) { gsap.from([a, b], { opacity: 0, duration: 0.15, scrollTrigger: { trigger: l, start: 'top 80%' } }); return; }
    gsap.from(a, { xPercent: -30, opacity: 0, ease: 'none', scrollTrigger: { trigger: l, start: 'top 90%', end: 'top 50%', scrub: 0.6 } });
    gsap.from(b, { xPercent: 30, opacity: 0, ease: 'none', scrollTrigger: { trigger: b, start: 'top 90%', end: 'top 50%', scrub: 0.6 } });
  });
}

function galeria() {
  $$('[data-galeria]').forEach((g) => {
    const trilho = g.querySelector('[data-galeria-trilho]');
    if (reduzido) { g.classList.add('galeria--nativa'); return; }
    const distancia = () => Math.max(0, trilho.scrollWidth - window.innerWidth);
    gsap.to(trilho, {
      x: () => -distancia(), ease: 'none',
      scrollTrigger: { trigger: g, start: 'top top', end: () => '+=' + distancia(), pin: true, scrub: 0.6, invalidateOnRefresh: true },
    });
    $$('.galeria__item', trilho).forEach((it, i) => {
      gsap.fromTo(it, { rotate: i % 2 ? 2 : -2 }, { rotate: i % 2 ? -1 : 1, ease: 'none',
        scrollTrigger: { trigger: g, start: 'top top', end: () => '+=' + distancia(), scrub: true } });
    });
  });
}

function muito() {
  $$('[data-muito]').forEach((palco) => {
    const parede = palco.querySelector('[data-muito-parede]');
    const mais = palco.querySelector('[data-muito-mais]');
    const palavra = palco.parentElement.querySelector('[data-muito-palavra]').dataset.muitoPalavra;
    const n = window.innerWidth < 768 ? 140 : 260;
    parede.append(...Array.from({ length: n }, () => { const s = document.createElement('span'); s.textContent = palavra; return s; }));
    const pals = [...parede.children];
    if (reduzido) { gsap.from(mais, { opacity: 0, duration: 0.15, scrollTrigger: { trigger: palco, start: 'top 60%' } }); return; }
    gsap.set(pals, { opacity: 0 });
    gsap.timeline({ scrollTrigger: { trigger: palco, start: 'top top', end: '+=180%', pin: true, scrub: 0.5 } })
      .to(pals, { opacity: 1, duration: 0.05, stagger: { each: 0.02 } })
      .fromTo(mais, { scale: 3, opacity: 0 }, { scale: 1, opacity: 1, duration: 0.6, ease: 'expo.out' })
      .to(parede, { opacity: 0.25, duration: 0.4 }, '<')
      .to({}, { duration: 0.4 });
  });
}

function ponto() {
  $$('[data-ponto]').forEach((p) => {
    const de = p.querySelector('[data-ponto-de]');
    const para = p.querySelector('[data-ponto-para]');
    gsap.set(para, { opacity: 0, yPercent: reduzido ? 0 : 60 });
    function trocar(v) {
      gsap.to(de, { opacity: v ? 0 : 1, yPercent: reduzido ? 0 : (v ? -60 : 0), duration: 0.3, ease: 'power2.out' });
      gsap.to(para, { opacity: v ? 1 : 0, yPercent: reduzido ? 0 : (v ? 0 : 60), duration: 0.3, ease: 'power2.out' });
    }
    ScrollTrigger.create({
      trigger: p, start: 'top 55%', end: 'max',
      onEnter: () => trocar(true), onLeaveBack: () => trocar(false),
    });
  });
}

// Celulares curtos: não prendem a tela. Quando aparecem, a conversa acontece
// sozinha: "digitando…" no topo (quando é ela) e no lugar do balão, depois a mensagem.
function telinhas() {
  $$('[data-telinha]').forEach((t) => {
    const conv = t.querySelector('[data-conversa]');
    const msgs = $$('.msg', t);
    const dias = $$('.celular__dia', t);
    const data = t.querySelector('[data-celular-data]');
    const dig = t.querySelector('[data-celular-digitando]');
    if (reduzido || !msgs.length) return;
    gsap.set([...msgs, ...dias], { opacity: 0 });
    gsap.set(dig, { opacity: 0 });
    aoVer(t, () => {
        const tl = gsap.timeline();
        msgs.forEach((m, i) => {
          const ela = m.classList.contains('msg--ela');
          const dia = m.previousElementSibling?.classList.contains('celular__dia') ? m.previousElementSibling : null;
          if (dia) tl.to(dia, { opacity: 1, duration: 0.2 });
          if (!i || m.classList.contains('msg--ini')) {
            const p = digitando(m);
            tl.add(() => { p.style.top = `${m.offsetTop}px`; conv.append(p); })
              .fromTo(p, { opacity: 0 }, { opacity: 1, duration: 0.15 });
            if (ela) tl.to(data, { opacity: 0, duration: 0.12 }, '<').to(dig, { opacity: 1, duration: 0.12 }, '<');
            tl.to(p, { opacity: 0, duration: 0.1, delay: Math.min(0.75, 0.3 + m.textContent.length * 0.008), onComplete: () => p.remove() });
            if (ela) tl.to(dig, { opacity: 0, duration: 0.1 }, '<').to(data, { opacity: 1, duration: 0.1 }, '<');
          }
          tl.fromTo(m, { opacity: 0, y: 10, scale: 0.94, transformOrigin: ela ? '0% 100%' : '100% 100%' },
            { opacity: 1, y: 0, scale: 1, duration: 0.32, ease: 'power3.out' })
            .to({}, { duration: 0.15 });
        });
    }, '0px 0px -25% 0px');
  });
}

function numeros() {
  $$('[data-conta]').forEach((el) => {
    const alvo = parseFloat(el.dataset.conta);
    const dec = parseInt(el.dataset.decimais, 10) || 0;
    const fmt = (v) => v.toLocaleString('pt-BR', { minimumFractionDigits: dec, maximumFractionDigits: dec });
    if (reduzido) return;
    const obj = { v: 0 };
    el.textContent = fmt(0);
    gsap.to(obj, {
      v: alvo, duration: alvo > 1000 ? 2.2 : 1.4, ease: 'power3.out',
      scrollTrigger: { trigger: el, start: 'top 88%' },
      onUpdate: () => { el.textContent = fmt(dec ? obj.v : Math.round(obj.v)); },
    });
  });
  $$('[data-duelo]').forEach((b) => {
    if (reduzido) return;
    gsap.from(b, { scaleX: 0, duration: 1, ease: 'power3.out', scrollTrigger: { trigger: b, start: 'top 90%' } });
  });
}

function painel() {
  const CHARS = 'ABCDEFGHIJLMNOPQRSTUVXZ';
  $$('[data-flap]').forEach((linha) => {
    const alvo = linha.dataset.flap.toUpperCase();
    const flaps = [...linha.children];
    const fim = () => flaps.forEach((f, i) => { f.textContent = alvo[i] === ' ' ? ' ' : alvo[i]; });
    if (reduzido) { fim(); return; }
    flaps.forEach((f) => { f.textContent = ' '; });
    ScrollTrigger.create({
      trigger: linha, start: 'top 85%', once: true,
      onEnter: () => flaps.forEach((f, i) => {
        let passos = 6 + i * 2;
        const id = setInterval(() => {
          if (--passos <= 0) { clearInterval(id); f.textContent = alvo[i] === ' ' ? ' ' : alvo[i]; return; }
          f.textContent = CHARS[(Math.random() * CHARS.length) | 0];
        }, 55);
      }),
    });
  });
}

// O cartão lacrado do pedido: só abre quando ela toca. O lacre se parte, saem
// coraçõezinhos, a tela esquenta e a revelação vem por partes, sem mudar a
// altura da página (cartão e texto ocupam o mesmo lugar).
function misterio(trilha) {
  $$('[data-misterio]').forEach((palco) => {
    const cartao = palco.querySelector('[data-misterio-cartao]');
    const pegar = (k) => palco.querySelector(`.misterio__${k}`);
    const [antes, grande, sim, eco, fecho, quando, resposta] = ['antes', 'grande', 'sim', 'eco', 'fecho', 'quando', 'resposta'].map(pegar);
    const balao = palco.querySelector('.misterio__balao .msg');
    const coracao = pegar('coracao');
    const traco = coracao.querySelector('path');
    const lacre = cartao.querySelector('.misterio__lacre');
    const brilho = pegar('brilho');
    const textos = [antes, grande, sim, eco, quando, balao, resposta, fecho].filter(Boolean);
    gsap.set(textos, { opacity: 0, y: 14 });
    gsap.set(coracao, { opacity: 0, scale: 0.6 });
    gsap.set(traco, { strokeDasharray: 70, strokeDashoffset: 70, fillOpacity: 0 });
    gsap.set(brilho, { opacity: 0 });
    gsap.set(cartao, { opacity: 0, y: 24, scale: 0.96 });
    aoVer(cartao, () => gsap.to(cartao, { opacity: 1, y: 0, scale: 1, duration: reduzido ? 0.15 : 0.9, ease: 'expo.out' }), '0px 0px -25% 0px');

    // Coraçõezinhos que saem do lacre quando ele se parte.
    const chuva = () => {
      const r = lacre.getBoundingClientRect(); const base = palco.getBoundingClientRect();
      const cx = r.left + r.width / 2 - base.left; const cy = r.top + r.height / 2 - base.top;
      for (let i = 0; i < 28; i++) {
        const c = document.createElement('span');
        c.className = 'misterio__voa'; c.setAttribute('aria-hidden', 'true'); c.textContent = '♥';
        c.style.left = `${cx}px`; c.style.top = `${cy}px`;
        c.style.color = i % 3 ? 'var(--rosa)' : 'var(--carmim-claro)';
        c.style.fontSize = `${gsap.utils.random(12, 30)}px`;
        palco.append(c);
        gsap.fromTo(c, { x: 0, y: 0, opacity: 1, scale: 0.3, rotate: gsap.utils.random(-30, 30) }, {
          x: gsap.utils.random(-170, 170), y: gsap.utils.random(-340, -60), scale: 1, rotate: gsap.utils.random(-60, 60),
          opacity: 0, duration: gsap.utils.random(1.6, 2.8), ease: 'power2.out', delay: gsap.utils.random(0, 0.25),
          onComplete: () => c.remove(),
        });
      }
    };

    cartao.addEventListener('click', () => {
      if (palco.classList.contains('aberto')) return;
      palco.classList.add('aberto');
      cartao.disabled = true;
      if (trilha) { trilha.nivel('alto'); setTimeout(() => trilha.nivel('normal'), 20000); }
      if (reduzido) {
        gsap.set(cartao, { autoAlpha: 0 });
        gsap.set([...textos, coracao, brilho], { opacity: 1, y: 0, scale: 1 });
        gsap.set(traco, { strokeDashoffset: 0, fillOpacity: 1 });
        return;
      }
      const tl = gsap.timeline()
        .to(lacre, { scale: 1.25, duration: 0.2, ease: 'power2.out' })
        .add(chuva)
        .to(lacre, { scale: 0, rotate: 25, opacity: 0, duration: 0.35, ease: 'back.in(2)' })
        .to(cartao, { autoAlpha: 0, scale: 1.06, y: -12, duration: 0.7, ease: 'power2.inOut' }, '-=0.15')
        .to(brilho, { opacity: 1, duration: 2.2, ease: 'sine.inOut' }, '<');
      if (antes) tl.to(antes, { opacity: 1, y: 0, duration: 0.9, ease: 'power2.out' }, '-=1.6');
      tl.to(grande, { opacity: 1, y: 0, duration: 1.3, ease: 'expo.out' }, '+=0.5')
        .to(coracao, { opacity: 1, scale: 1, duration: 0.5, ease: 'back.out(2)' }, '+=0.4')
        .to(traco, { strokeDashoffset: 0, duration: 1.4, ease: 'power1.inOut' }, '<')
        .to(traco, { fillOpacity: 1, duration: 0.6 })
        .add(() => coracao.classList.add('batendo'));
      if (sim) tl.to(sim, { opacity: 1, y: 0, duration: 1, ease: 'power2.out' }, '+=0.2');
      if (eco) {
        tl.to(eco, { opacity: 1, y: 0, duration: 0.6 }, '+=1.2')
          .to(quando, { opacity: 1, y: 0, duration: 0.5 })
          .to(balao, { opacity: 1, y: 0, duration: 0.5, ease: 'power3.out' }, '+=0.2')
          .to(resposta, { opacity: 1, y: 0, duration: 0.9, ease: 'back.out(1.6)' }, '+=0.9');
      }
      if (fecho) tl.to(fecho, { opacity: 1, y: 0, duration: 1.1, ease: 'power2.out' }, '+=1.2');
    });
  });
}

function virada() {
  $$('[data-virada]').forEach((v) => {
    const ponte = v.querySelector('[data-virada-ponte]');
    if (reduzido) { gsap.from(ponte, { opacity: 0, duration: 0.15, scrollTrigger: { trigger: v, start: 'top 70%' } }); return; }
    const tl = gsap.timeline()
      .fromTo(v, { backgroundColor: 'rgba(8, 3, 6, 0)' }, { backgroundColor: 'rgba(8, 3, 6, 1)', duration: 0.5 })
      .fromTo(ponte, { opacity: 0, y: 16 }, { opacity: 1, y: 0, duration: 0.6, ease: 'power2.out' })
      .to({}, { duration: 1.3 })
      .to(ponte, { opacity: 0, duration: 0.5 })
      .to(v, { backgroundColor: 'rgba(8, 3, 6, 0)', duration: 0.5 }, '<');
    ScrollTrigger.create({ animation: tl, trigger: v, start: 'top top', end: '+=180%', pin: true, scrub: 0.8 });
  });
  $$('[data-namoro]').forEach((n) => {
    const relogio = n.querySelector('.contador--namoro');
    const depois = n.querySelector('[data-namoro-depois]');
    if (reduzido) { gsap.from([relogio, depois], { opacity: 0, duration: 0.15, scrollTrigger: { trigger: n, start: 'top 70%' } }); return; }
    gsap.fromTo(relogio, { opacity: 0, scale: 0.6 }, {
      opacity: 1, scale: 1, duration: 0.9, ease: 'expo.out',
      scrollTrigger: { trigger: relogio, start: 'top 80%' },
    });
    if (depois) {
      gsap.fromTo(depois, { opacity: 0, y: 14 }, {
        opacity: 1, y: 0, duration: 0.8, ease: 'power2.out',
        scrollTrigger: { trigger: depois, start: 'top 78%' },
      });
    }
  });
}

function carta() {
  $$('[data-linhas]').forEach((p) => {
    if (reduzido) { gsap.from(p, { opacity: 0, duration: 0.15, scrollTrigger: { trigger: p, start: 'top 85%' } }); return; }
    // As linhas acendem uma a uma com a rolagem: um gatilho por parágrafo, não por linha.
    const linhas = SplitText.create(p, { type: 'lines', linesClass: 'linha' }).lines;
    gsap.timeline({ scrollTrigger: { trigger: p, start: 'top 85%', end: 'bottom 60%', scrub: true } })
      .fromTo(linhas, { opacity: 0.12 }, { opacity: 1, ease: 'none', duration: 1, stagger: 1 });
  });
}

function fundo() {
  $$('[data-tema]').forEach((s) => {
    const cor = TEMAS[s.dataset.tema] || TEMAS.noite;
    ScrollTrigger.create({
      trigger: s, start: 'top 55%', end: 'bottom 55%', refreshPriority: -1,
      onToggle: (st) => st.isActive && gsap.to(document.body, { backgroundColor: cor, duration: reduzido ? 0 : 0.8, ease: 'power1.out', overwrite: 'auto' }),
    });
  });
}

function progresso(barra) {
  const segs = $$('[data-seg]');
  barra.replaceChildren(...segs.map((s) => {
    const seg = document.createElement('span');
    seg.className = 'progresso__seg';
    seg.innerHTML = '<i></i>';
    return seg;
  }));
  const fills = $$('i', barra);
  segs.forEach((s, i) => {
    const prox = segs[i + 1];
    ScrollTrigger.create({
      trigger: s, start: 'top 60%', refreshPriority: -1,
      endTrigger: prox || document.body, end: prox ? 'top 60%' : 'bottom bottom',
      onUpdate: (st) => gsap.set(fills[i], { scaleX: st.progress }),
      onRefresh: (st) => gsap.set(fills[i], { scaleX: st.progress }),
    });
  });
}

// Número grande vazado do capítulo sobe mais devagar que o resto (parallax),
// e a linha ao lado do "Capítulo N" se desenha conforme a rolagem.
function cabecas() {
  $$('[data-cap-numero]').forEach((n) => {
    if (reduzido) return;
    gsap.fromTo(n, { yPercent: 40, opacity: 0 }, {
      yPercent: -40, opacity: 1, ease: 'none',
      scrollTrigger: { trigger: n.parentElement, start: 'top bottom', end: 'bottom top', scrub: true },
    });
  });
  $$('[data-cap-linha]').forEach((l) => {
    if (reduzido) { gsap.set(l, { scaleX: 1 }); return; }
    gsap.set(l, { scaleX: 0 });
    aoVer(l, () => gsap.to(l, { scaleX: 1, duration: 1.2, ease: 'power2.inOut' }));
  });
}

// Faixas de frases: correm de lado com a rolagem, uma pra cada direção.
function faixas() {
  $$('[data-faixa]').forEach((f, i) => {
    const trilho = f.querySelector('[data-faixa-trilho]');
    if (reduzido) return;
    const ida = i % 2 === 0;
    gsap.fromTo(trilho, { xPercent: ida ? 0 : -33.333 }, {
      xPercent: ida ? -33.333 : 0, ease: 'none',
      scrollTrigger: { trigger: f, start: 'top bottom', end: 'bottom top', scrub: 0.4 },
    });
    gsap.fromTo(f, { rotate: ida ? -3 : 3 }, {
      rotate: ida ? 2 : -2, ease: 'none',
      scrollTrigger: { trigger: f, start: 'top bottom', end: 'bottom top', scrub: true },
    });
  });
}

// "Eu amo…": a tela fica presa e cada coisa entra por baixo empurrando a anterior.
function amo() {
  $$('[data-amo]').forEach((palco) => {
    const itens = $$('.amo__item', palco);
    const n = palco.querySelector('[data-amo-n]');
    if (reduzido || !itens.length) { palco.classList.add('amo-palco--lista'); return; }
    gsap.set(itens, { yPercent: 110, opacity: 0 });
    gsap.set(itens[0], { yPercent: 0, opacity: 1 });
    const tl = gsap.timeline({
      scrollTrigger: {
        trigger: palco, start: 'top top', end: `+=${itens.length * 28}%`, pin: true, scrub: 0.5,
        onUpdate: (st) => { n.textContent = String(Math.min(itens.length, 1 + Math.floor(st.progress * itens.length))); },
      },
    });
    itens.forEach((it, i) => {
      if (!i) return;
      // Sai uma, entra a outra (sem as duas na tela ao mesmo tempo), e segura um pouco.
      tl.to(itens[i - 1], { yPercent: -110, opacity: 0, duration: 0.6, ease: 'power2.in' })
        .fromTo(it, { yPercent: 110, opacity: 0 }, { yPercent: 0, opacity: 1, duration: 0.6, ease: 'power2.out' })
        .to({}, { duration: 0.5 });
    });
    tl.to({}, { duration: 0.8 });
  });
}

// Mapa dos lugares: o caminho se desenha com a rolagem e cada ponto acende quando o traço chega.
function mapa() {
  $$('[data-mapa]').forEach((m) => {
    const cam = m.querySelector('[data-mapa-caminho]');
    const pontos = $$('[data-mapa-ponto]', m);
    pontos.forEach((pt) => {
      const b = pt.querySelector('button');
      const t = pt.querySelector('.mapa__texto');
      b.addEventListener('click', () => {
        const abrir = b.getAttribute('aria-expanded') !== 'true';
        pontos.forEach((o) => { o.querySelector('button').setAttribute('aria-expanded', 'false'); o.querySelector('.mapa__texto').hidden = true; o.classList.remove('aberto'); });
        b.setAttribute('aria-expanded', String(abrir)); t.hidden = !abrir; pt.classList.toggle('aberto', abrir);
      });
    });
    if (reduzido) return;
    const L = cam.getTotalLength();
    gsap.set(cam, { strokeDasharray: L, strokeDashoffset: L });
    gsap.to(cam, { strokeDashoffset: 0, ease: 'none', scrollTrigger: { trigger: m, start: 'top 70%', end: 'bottom 70%', scrub: 0.6 } });
    gsap.set(pontos, { opacity: 0.25, scale: 0.85 });
    pontos.forEach((pt) => aoVer(pt, () => gsap.to(pt, { opacity: 1, scale: 1, duration: 0.4, ease: 'power2.out' }), '0px 0px -30% 0px'));
  });
}

let UI_DICA = '';
export function iniciarEfeitos({ barra, abaixar, trilha, ui = {} }) {
  UI_DICA = ui.continua || '';
  // Cada gatilho novo mede a página inteira na hora em que nasce. Com a história
  // escondida essas medidas custam quase nada; depois mede tudo uma vez só.
  dividirTudo();
  const historia = document.getElementById('historia');
  historia.style.display = 'none';
  fundo();
  cabecas();
  faixas();
  amo();
  titulos();
  textos();
  memoria();
  story();
  celulares(trilha);
  revelacoes();
  respiros(trilha);
  beijo(abaixar);
  adesivo();
  placar();
  lados();
  galeria();
  muito();
  ponto();

  numeros();
  painel();
  misterio(trilha);
  virada();
  fotos();
  telinhas();
  conversas();
  progresso(barra);
  historia.style.display = '';
  // Estes precisam da página visível: a carta quebra por linha e o mapa mede o caminho.
  carta();
  mapa();
  // Os gatilhos foram criados por tipo, não na ordem da página: reordena antes de medir.
  ScrollTrigger.sort();
  // A primeira medida ainda carrega o que foi guardado com a história escondida
  // (telas presas com altura zero) e erra as posições depois delas. A segunda,
  // já com tudo no lugar, acerta: sem ela um celular ficava por cima do vídeo.
  ScrollTrigger.refresh();
  ScrollTrigger.refresh();
  if (document.fonts.status !== 'loaded') document.fonts.ready.then(() => ScrollTrigger.refresh());

  // Se qualquer coisa mudar a altura da história depois (foto, fonte, vídeo),
  // recalcula todas as posições, senão textos podem ficar sem aparecer.
  let altura = historia.offsetHeight;
  let pendente = false;
  let ultimaRolagem = 0;
  let espera;
  ScrollTrigger.addEventListener('refresh', () => { altura = historia.offsetHeight; pendente = false; });
  window.addEventListener('scroll', () => { ultimaRolagem = performance.now(); }, { passive: true });
  const quandoParar = () => {
    clearTimeout(espera);
    const falta = 700 - (performance.now() - ultimaRolagem);
    if (falta > 0) { espera = setTimeout(quandoParar, falta); return; }
    if (pendente) ScrollTrigger.refresh();
  };
  new ResizeObserver(() => {
    if (Math.abs(historia.offsetHeight - altura) < 2) return;
    pendente = true;
    quandoParar();
  }).observe(historia);
  window.addEventListener('load', () => { pendente = true; quandoParar(); }, { once: true });
}

export const atualizar = () => ScrollTrigger.refresh();
