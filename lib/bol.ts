// Haalt het bol.com product-ID uit een geplakte productlink, of geeft het ID direct terug.
// Productlinks zien er zo uit: https://www.bol.com/nl/nl/p/titel-van-het-boek/1001004000968641/
export function extractBolProductId(input: string): string | null {
  const trimmed = input.trim();
  if (!trimmed) return null;
  if (/^\d{6,20}$/.test(trimmed)) return trimmed;
  const match = trimmed.match(/\/p\/[^/]+\/(\d{6,20})/);
  return match ? match[1] : null;
}

export type BolResultaat = {
  id: string;
  titel: string;
  afbeelding: string | null;
};

let gecachedToken: { token: string; verlooptOp: number } | null = null;

async function haalBolToken(): Promise<string | null> {
  const clientId = process.env.BOL_CLIENT_ID;
  const clientSecret = process.env.BOL_CLIENT_SECRET;
  if (!clientId || !clientSecret) return null;

  if (gecachedToken && gecachedToken.verlooptOp > Date.now()) {
    return gecachedToken.token;
  }

  try {
    const basicAuth = Buffer.from(`${clientId}:${clientSecret}`).toString("base64");
    const res = await fetch("https://login.bol.com/token?grant_type=client_credentials", {
      method: "POST",
      headers: {
        Authorization: `Basic ${basicAuth}`,
        Accept: "application/json",
      },
    });

    if (!res.ok) {
      console.error("Bol.com token-fout:", res.status, await res.text());
      return null;
    }

    const data = await res.json();
    gecachedToken = {
      token: data.access_token,
      // 30 seconden marge nemen voordat de token écht verloopt
      verlooptOp: Date.now() + (data.expires_in - 30) * 1000,
    };
    return gecachedToken.token;
  } catch (e) {
    console.error("Bol.com token-fout:", e);
    return null;
  }
}

export async function zoekBolProduct(zoekterm: string): Promise<BolResultaat | null> {
  const token = await haalBolToken();
  if (!token) return null;

  try {
    const url =
      `https://api.bol.com/marketing/catalog/v1/products/search` +
      `?search-term=${encodeURIComponent(zoekterm)}&country-code=NL&page-size=1&include-image=true`;

    const res = await fetch(url, {
      headers: {
        Authorization: `Bearer ${token}`,
        "Accept-Language": "nl",
        Accept: "application/json",
      },
      next: { revalidate: 3600 },
    });

    if (!res.ok) {
      console.error("Bol.com zoek-fout:", res.status, await res.text());
      return null;
    }

    const data = await res.json();
    const product = data.results?.[0];
    if (!product) return null;

    return {
      id: product.bolProductId,
      titel: product.title,
      afbeelding: product.image?.url ?? null,
    };
  } catch (e) {
    console.error("Bol.com zoek-fout:", e);
    return null;
  }
}
