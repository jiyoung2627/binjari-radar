/** @type {import('next').NextConfig} */
const nextConfig = {
  poweredByHeader: false,
  // STATIC_EXPORT=1 은 샘플 데이터 미리보기 전용. 실제 배포(Vercel)에서는 쓰지 않는다.
  ...(process.env.STATIC_EXPORT === "1" ? { output: "export", trailingSlash: true } : {}),
};
export default nextConfig;
