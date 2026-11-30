/* Roda antes da primeira pintura (carregado no <head>). Fica em arquivo próprio, e não
   dentro do HTML, porque a política de segurança do site só permite scripts dos arquivos do app. */
// tema salvo, para não piscar
try{ var th = JSON.parse(localStorage.getItem('frio.settings')||'{}').theme; if(th==='light'||th==='dark') document.documentElement.dataset.theme = th; }catch(e){}
document.documentElement.classList.add('js');
// ?demo abre só a demonstração, como página própria (QR code para visitantes)
if(/[?&]demo(=|&|$)/.test(location.search)){ document.documentElement.classList.add('solo'); document.title = 'Demo ao vivo · Cadeia de Frio'; }
