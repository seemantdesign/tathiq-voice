import { redirect } from "next/navigation";

// A short link for evaluators: the chat, playing a made-up conversation by itself.
export default function DemoPage() {
  redirect("/start?demo=1");
}
