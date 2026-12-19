import { load } from "../../../lib/load";
import { report } from "../../../lib/usage";
export const dynamic = "force-dynamic";
export async function GET(request: Request) {
  try {
    return Response.json(
      report(await load(), new URL(request.url).searchParams),
    );
  } catch (e) {
    return Response.json(
      {
        error:
          e instanceof RangeError
            ? e.message
            : "Usage data is unavailable. Run npm run demo to prepare the dataset.",
      },
      { status: e instanceof RangeError ? 400 : 503 },
    );
  }
}
