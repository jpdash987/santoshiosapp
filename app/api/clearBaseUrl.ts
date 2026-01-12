import { clearBaseUrl } from "../api/http";
export async function clearDevBase() {
  await clearBaseUrl();
  console.log("Cleared stored baseUrl");
}