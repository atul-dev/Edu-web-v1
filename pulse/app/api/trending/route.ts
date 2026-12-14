import { connection } from "next/server";
import { handleTrendingRequest } from "@/lib/api/trending-handler";

export const maxDuration = 60;

export async function GET(request: Request): Promise<Response> {
  await connection();
  return handleTrendingRequest(request);
}
