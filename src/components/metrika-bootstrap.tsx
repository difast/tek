import { analyticsConsentKey, metrikaId } from '@/lib/analytics-config';

export function MetrikaBootstrap() {
  if (!metrikaId) return null;

  const script = `(function (id, consentKey) {
    function start() {
      var path = location.pathname;
      if (path === '/crm' || path.indexOf('/crm/') === 0 || window.fortraceMetrikaPage !== undefined) return;
      try {
        if (localStorage.getItem(consentKey) !== 'yes') return;
      } catch (_) { return; }

      window.fortraceMetrikaPage = path;
      window.dataLayer = window.dataLayer || [];
      window.ym = window.ym || function () {
        (window.ym.a = window.ym.a || []).push(arguments);
      };
      window.ym.l = Date.now();

      var url = 'https://mc.yandex.ru/metrika/tag.js?id=' + id;
      if (!Array.prototype.some.call(document.scripts, function (tag) { return tag.src === url; })) {
        var loader = document.createElement('script');
        loader.async = true;
        loader.src = url;
        document.head.appendChild(loader);
      }
      window.ym(id, 'init', {
        ssr: true, webvisor: true, clickmap: true, ecommerce: 'dataLayer',
        referrer: document.referrer, url: location.href, accurateTrackBounce: true, trackLinks: true
      });
    }
    window.fortraceStartMetrika = start;
    start();
  })(${metrikaId}, ${JSON.stringify(analyticsConsentKey)});`;

  return <script id="fortrace-metrika" dangerouslySetInnerHTML={{__html:script}}/>;
}
