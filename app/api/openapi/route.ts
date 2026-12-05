import { openapi } from "@/backend/docs/openapi";

export const dynamic = "force-static";
export const GET = () => Response.json(openapi);
