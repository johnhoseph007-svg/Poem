// Filebase S3-compatible client. Media and encrypted database backups share one bucket.
const DEFAULT_MEDIA_BUCKET = "jj-the-one-media";
const ENDPOINT_SUFFIX = ".s3.filebase.io";

function hmacSha256(keyBytes, msg, enc) {
  const key = keyBytes instanceof ArrayBuffer
    ? crypto.subtle.importKey("raw", keyBytes, { name: "HMAC", hash: "SHA-256" }, false, ["sign"])
    : Promise.resolve(keyBytes);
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
function bucketHost(bucket) {
  if (!/^[a-z0-9][a-z0-9.-]{1,61}[a-z0-9]$/.test(bucket)) throw new Error("Invalid Filebase bucket name");
  return bucket + ENDPOINT_SUFFIX;
}
function objectPath(key) {
  return "/" + key.split("/").map(encodeURIComponent).join("/");
}
function credentials(env) {
  if (!env.FILEBASE_KEY || !env.FILEBASE_SECRET) throw new Error("File uploads/backups are not configured: add FILEBASE_KEY and FILEBASE_SECRET secrets.");
  return { accessKey: env.FILEBASE_KEY, secretKey: env.FILEBASE_SECRET };
}

// AWS Signature Version 4 presigner for a bucket-specific virtual-hosted Filebase URL.
export async function presignPut(env, key, contentType, expiresSec = 900) {
  const { accessKey, secretKey } = credentials(env);
  const bucket = env.FILEBASE_BUCKET || DEFAULT_MEDIA_BUCKET;
  const host = bucketHost(bucket);
  const region = "auto", service = "s3";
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
  const canonicalHeaders = `content-type:${contentType}\nhost:${host}\n`;
  const canonicalRequest = ["PUT", objectPath(key), sortedQ, canonicalHeaders, "content-type;host", "UNSIGNED-PAYLOAD"].join("\n");
  const canonicalHash = await sha256Hex(canonicalRequest);
  const scope = `${dateStamp}/${region}/${service}/aws4_request`;
  const stringToSign = ["AWS4-HMAC-SHA256", amzDate, scope, canonicalHash].join("\n");
  let signingKey = await crypto.subtle.importKey("raw", new TextEncoder().encode("AWS4" + secretKey), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  for (const part of [dateStamp, region, service, "aws4_request"]) signingKey = await hmacSha256(signingKey, part);
  const signature = await hmacSha256(signingKey, stringToSign, true);
  return `https://${host}${objectPath(key)}?${sortedQ}&X-Amz-Signature=${signature}`;
}



// AWS Signature Version 4 presigner for private-object browser reads.
export async function presignGet(env, key, expiresSec = 3600) {
  const { accessKey, secretKey } = credentials(env);
  const bucket = env.FILEBASE_BUCKET || DEFAULT_MEDIA_BUCKET;
  const host = bucketHost(bucket);
  const region = "auto", service = "s3";
  const now = new Date();
  const amzDate = now.toISOString().replace(/[-:]/g, "").split(".")[0] + "Z";
  const dateStamp = amzDate.slice(0, 8);
  const credential = `${accessKey}/${dateStamp}/${region}/${service}/aws4_request`;
  const query = {
    "X-Amz-Algorithm": "AWS4-HMAC-SHA256",
    "X-Amz-Credential": credential,
    "X-Amz-Date": amzDate,
    "X-Amz-Expires": String(expiresSec),
    "X-Amz-SignedHeaders": "host",
  };
  const sortedQ = Object.keys(query).sort().map((k) => `${encodeURIComponent(k)}=${encodeURIComponent(query[k])}`).join("&");
  const canonicalHeaders = `host:${host}\\n`;
  const canonicalRequest = ["GET", objectPath(key), sortedQ, canonicalHeaders, "host", "UNSIGNED-PAYLOAD"].join("\\n");
  const canonicalHash = await sha256Hex(canonicalRequest);
  const scope = `${dateStamp}/${region}/${service}/aws4_request`;
  const stringToSign = ["AWS4-HMAC-SHA256", amzDate, scope, canonicalHash].join("\\n");
  let signingKey = await crypto.subtle.importKey("raw", new TextEncoder().encode("AWS4" + secretKey), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  for (const part of [dateStamp, region, service, "aws4_request"]) signingKey = await hmacSha256(signingKey, part);
  const signature = await hmacSha256(signingKey, stringToSign, true);
  return `https://${host}${objectPath(key)}?${sortedQ}&X-Amz-Signature=${signature}`;
}

// Server-side PUT for daily backups. The media bucket is public-read, so encrypt
// backup contents with a key derived from FILEBASE_SECRET before uploading.
async function encryptBackup(secret, plaintext) {
  const rawKey = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(secret));
  const key = await crypto.subtle.importKey("raw", rawKey, "AES-GCM", false, ["encrypt"]);
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const ciphertext = new Uint8Array(await crypto.subtle.encrypt(
    { name: "AES-GCM", iv },
    key,
    new TextEncoder().encode(plaintext)
  ));
  const packed = new Uint8Array(iv.length + ciphertext.length);
  packed.set(iv, 0);
  packed.set(ciphertext, iv.length);
  let binary = "";
  for (let i = 0; i < packed.length; i += 0x8000) binary += String.fromCharCode(...packed.subarray(i, i + 0x8000));
  return "JJTB1:" + btoa(binary);
}

export async function putObject(env, key, body) {
  const { accessKey, secretKey } = credentials(env);
  const bucket = env.FILEBASE_BUCKET || DEFAULT_MEDIA_BUCKET;
  const host = bucketHost(bucket);
  const contentType = "application/octet-stream";
  body = await encryptBackup(secretKey, body);
  const region = "auto", service = "s3";
  const now = new Date();
  const amzDate = now.toISOString().replace(/[-:]/g, "").split(".")[0] + "Z";
  const dateStamp = amzDate.slice(0, 8);
  const payloadHash = await sha256Hex(body);
  const canonicalHeaders = `content-type:${contentType}\nhost:${host}\nx-amz-content-sha256:${payloadHash}\nx-amz-date:${amzDate}\n`;
  const signedHeaders = "content-type;host;x-amz-content-sha256;x-amz-date";
  const canonicalRequest = ["PUT", objectPath(key), "", canonicalHeaders, signedHeaders, payloadHash].join("\n");
  const canonicalHash = await sha256Hex(canonicalRequest);
  const scope = `${dateStamp}/${region}/${service}/aws4_request`;
  const stringToSign = ["AWS4-HMAC-SHA256", amzDate, scope, canonicalHash].join("\n");
  let signingKey = await crypto.subtle.importKey("raw", new TextEncoder().encode("AWS4" + secretKey), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  for (const part of [dateStamp, region, service, "aws4_request"]) signingKey = await hmacSha256(signingKey, part);
  const signature = await hmacSha256(signingKey, stringToSign, true);
  const auth = `AWS4-HMAC-SHA256 Credential=${accessKey}/${scope}, SignedHeaders=${signedHeaders}, Signature=${signature}`;
  const response = await fetch(`https://${host}${objectPath(key)}`, {
    method: "PUT",
    headers: { "Content-Type": contentType, "x-amz-date": amzDate, "x-amz-content-sha256": payloadHash, Authorization: auth },
    body,
  });
  if (!response.ok) throw new Error("Filebase backup PUT failed: " + response.status + " " + (await response.text()).slice(0, 300));
  return true;
}
