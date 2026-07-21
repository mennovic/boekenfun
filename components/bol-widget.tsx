"use client";

import { useMemo } from "react";

// Rendert de officiële bol.com partner-productwidget (cover, prijs, rating, koopknop).
// Draait in een eigen iframe omdat het widget-script intern document.write() gebruikt,
// wat browsers blokkeren zodra een script pas na het laden van de pagina wordt toegevoegd.
export function BolWidget({ productId }: { productId: string }) {
  const siteId = process.env.NEXT_PUBLIC_BOL_SITE_ID;

  const uniekeId = useMemo(
    () => `bol_${productId}_${Math.random().toString(36).slice(2, 10)}`,
    [productId]
  );

  if (!siteId) return null;

  const srcDoc = `<!DOCTYPE html>
<html>
  <head>
    <style>
      html, body { margin: 0; padding: 0; background: transparent; font-family: sans-serif; overflow: hidden; }
    </style>
  </head>
  <body>
    <script type="text/javascript">
      var bol_sitebar_v2 = {
        "id": "${uniekeId}",
        "baseUrl": "partner.bol.com",
        "productId": "${productId}",
        "familyId": "",
        "siteId": "${siteId}",
        "target": true,
        "rating": true,
        "price": true,
        "deliveryDescription": true,
        "button": true,
        "linkName": "",
        "linkSubId": ""
      };
    </script>
    <script
      type="text/javascript"
      src="https://partner.bol.com/promotion/static/js/partnerProductlinkV2.js"
      id="${uniekeId}"
    ></script>
  </body>
</html>`;

  return (
    <iframe
      srcDoc={srcDoc}
      title="Bol.com product"
      className="w-full border-0"
      style={{ height: 230 }}
      scrolling="no"
      sandbox="allow-scripts allow-same-origin allow-popups allow-popups-to-escape-sandbox allow-top-navigation-by-user-activation"
    />
  );
}
