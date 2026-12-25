/** Modo debug: só com `?debug=1` no endereço (ferramenta de teste). */
export const DEBUG = new URLSearchParams(window.location.search).get('debug') === '1';
