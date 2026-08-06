import { NextResponse } from "next/server";
import { MIRO_FEATURE_DISABLED_MESSAGE } from "./feature";

export function miroFeatureDisabledResponse() {
  return NextResponse.json(
    {
      error: MIRO_FEATURE_DISABLED_MESSAGE,
      disabled: true,
      beta: true,
    },
    { status: 503 }
  );
}
