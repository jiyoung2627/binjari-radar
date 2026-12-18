/** GenRank.com API 오류 (status: HTTP 상태, code: API 오류 코드) */
export class GenRankError extends Error {
  constructor(public status: number, public code: string, message: string) {
    super(message);
  }
}
