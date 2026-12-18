// Filebase S3-compatible client: presigned PUT (direct upload from browser) + server-side PUT (backups).
const ENDPOINT = "https://s3.filebase.com";

function hmacSha256(keyBytes, msg, enc) {
  const key = keyBytes instanceof ArrayBuffer ? crypto.subtle.importKey("raw", keyBytes, { name: "HMAC", hash: "SHA-256" }, false, ["sign"]) : Promise.resolve(keyBytes);
  return key.then(async (k) => {
    const sig = await crypto.subtle.sign("HMAC", k, new TextEncoder().encode(msg));
    return enc ? bufferToHex(sig) : sig;
  });
}
function bufferToHex(buf) {
  return [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, "0")).join("");
}
function sha256Hex(text) {
  return crypto.subtle.digest("SHA-256", new TextEncoder().encode(text)).then(bufferToHex);
}

// Minimal AWS Signature Version 4 presigner for PUT
export async function presignPut(env, key, contentType, expiresSec = 900) {
  const accessKey = env.FILEBASE_KEY, secretKey = env.FILEBASE_SECRET;
  const region = "us-east-1", service = "s3";
  const now = new Date();
  const amzDate = now.toISOString().replace(/[-:]/g, "").split(".")[0] + "Z";
  const dateStamp = amzDate.slice(0, 8);
  const credential = `${accessKey}/${dateStamp}/${region}/${service}/aws4_request`;

  const query = {
    "X-Amz-Algorithm": "AWS4-HMAC-SHA256",
    "X-Amz-Credential": credential,
    "X-Amz-Date": amzDate,
    "X-Amz-Expires": String(expiresSec),
    "X-Amz-SignedHeaders": "content-type;host",
  };
  const sortedQ = Object.keys(query).sort().map((k) => `${encodeURIComponent(k)}=${encodeURIComponent(query[k])}`).join("&");
  const canonicalHeaders = `content-type:${contentType}\nhost:s3.filebase.com\n`;
  const canonicalRequest = ["PUT", "/" + key.split("/").map(encodeURIComponent).join("/"), sortedQ, canonicalHeaders, "content-type;host", "UNSIGNED-PAYLOAD"].join("\n");
  const canonicalHash = await sha256Hex(canonicalRequest);

  const stringToSign = ["AWS4-HMAC-SHA256", amzDate, `${dateStamp}/${region}/${service}/aws4_request`, canonicalHash].join("\n");
  let k = await crypto.subtle.importKey("raw", new TextEncoder().encode("AWS4" + secretKey), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  for (const part of [dateStamp, region, service, "aws4_request"]) {
    k = await hmacSha256(k, part);
  }
  const signature = await hmacSha256(k, stringToSign, true);
  return `${ENDPOINT}/${key.split("/").map(encodeURIComponent).join("/")}?${sortedQ}&X-Amz-Signature=${signature}`;
}

// Server-side PUT (used by the daily D1 backup cron)
export async function putObject(env, key, body, contentType = "application/json") {
  const accessKey = env.FILEBASE_KEY, secretKey = env.FILEBASE_SECRET;
  const region = "us-east-1", service = "s3";
  const now = new Date();
  const amzDate = now.toISOString().replace(/[-:]/g, "").split(".")[0] + "Z";
  const dateStamp = amzDate.slice(0, 8);
  const payloadHash = await sha256Hex(body);
  const canonicalHeaders = `content-type:${contentType}\nhost:s3.filebase.com\nx-amz-content-sha256:${payloadHash}\nx-amz-date:${amzDate}\n`;
  const signedHeaders = "content-type;host;x-amz-content-sha256;x-amz-date";
  const canonicalRequest = ["PUT", "/" + key.split("/").map(encodeURIComponent).join("/"), "", canonicalHeaders, signedHeaders, payloadHash].join("\n");
  const canonicalHash = await sha256Hex(canonicalRequest);
  const scope = `${dateStamp}/${region}/${service}/aws4_request`;
  const stringToSign = ["AWS4-HMAC-SHA256", amzDate, scope, canonicalHash].join("\n");
  let k = await crypto.subtle.importKey("raw", new TextEncoder().encode("AWS4" + secretKey), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  for (const part of [dateStamp, region, service, "aws4_request"]) k = await hmacSha256(k, part);
  const signature = await hmacSha256(k, stringToSign, true);

  const auth = `AWS4-HMAC-SHA256 Credential=${accessKey}/${scope}, SignedHeaders=${signedHeaders}, Signature=${signature}`;
  const res = await fetch(`${ENDPOINT}/${key.split("/").map(encodeURIComponent).join("/")}`, {
    method: "PUT",
    headers: { "Content-Type": contentType, "x-amz-date": amzDate, "x-amz-content-sha256": payloadHash, Authorization: auth },
    body,
  });
  if (!res.ok) throw new Error("Filebase PUT failed: " + res.status + " " + (await res.text()));
  return true;
}
