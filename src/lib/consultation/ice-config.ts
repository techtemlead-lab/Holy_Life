const DEFAULT_STUN_SERVERS: RTCIceServer[] = [
  { urls: "stun:stun.l.google.com:19302" },
  { urls: "stun:stun1.l.google.com:19302" },
];

export function buildRtcConfiguration(): RTCConfiguration {
  const iceServers: RTCIceServer[] = [...DEFAULT_STUN_SERVERS];

  const turnUrl = (process.env.NEXT_PUBLIC_TURN_URL ?? "").trim();
  const turnUsername = (process.env.NEXT_PUBLIC_TURN_USERNAME ?? "").trim();
  const turnCredential = (process.env.NEXT_PUBLIC_TURN_CREDENTIAL ?? "").trim();

  if (turnUrl) {
    const urls = turnUrl
      .split(",")
      .map((item) => item.trim())
      .filter(Boolean);
    if (urls.length > 0) {
      iceServers.push({
        urls,
        ...(turnUsername ? { username: turnUsername } : {}),
        ...(turnCredential ? { credential: turnCredential } : {}),
      });
    }
  }

  return {
    iceServers,
    iceCandidatePoolSize: 4,
  };
}
