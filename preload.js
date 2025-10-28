// preload.js

// Todo o código Node.js no processo principal está disponível neste script de pré-carregamento.
// Ele tem os mesmos privilégios de sandbox de uma extensão do Chrome.
window.addEventListener('DOMContentLoaded', () => {
  console.log('Ambiente Electron carregado com sucesso. A aplicação Moneta está a correr.');
  
  const replaceText = (selector, text) => {
    const element = document.getElementById(selector);
    if (element) element.innerText = text;
  };

  for (const dependency of ['chrome', 'node', 'electron']) {
    replaceText(`${dependency}-version`, process.versions[dependency]);
  }
});
