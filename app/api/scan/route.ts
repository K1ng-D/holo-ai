import { NextResponse } from "next/server";
import { spawn } from "child_process";
import { db } from "@/lib/firebase";
import {
  collection,
  addDoc,
  updateDoc,
  doc,
  serverTimestamp,
} from "firebase/firestore";

function runWhatWeb(url: string): Promise<string> {
  return new Promise((resolve, reject) => {
    const process = spawn("ruby", ["tools/whatweb/whatweb", "-v", url]);

    let output = "";

    process.stdout.on("data", (data) => {
      output += data.toString();
    });

    process.stderr.on("data", (data) => {
      output += data.toString();
    });

    process.on("close", () => resolve(output));
    process.on("error", (err) => reject(err));
  });
}

function runNuclei(url: string): Promise<string> {
  return new Promise((resolve, reject) => {
    const process = spawn("nuclei", ["-u", url]);

    let output = "";

    process.stdout.on("data", (data) => {
      output += data.toString();
    });

    process.stderr.on("data", (data) => {
      output += data.toString();
    });

    process.on("close", () => resolve(output));
    process.on("error", (err) => reject(err));
  });
}

export async function POST(req: Request) {
  try {
    const { targetId, targetUrl, scanType } = await req.json();

    const scanRef = await addDoc(collection(db, "scans"), {
      targetId,
      targetUrl,
      scanType,
      status: "processing",
      progress: 0,
      createdAt: serverTimestamp(),
    });

    const whatwebResult = await runWhatWeb(targetUrl);

    await updateDoc(doc(db, "scans", scanRef.id), {
      progress: 50,
      whatwebResult,
    });

    let nucleiResult = "";

    if (scanType === "full") {
      nucleiResult = await runNuclei(targetUrl);
    }

    await updateDoc(doc(db, "scans", scanRef.id), {
      progress: 100,
      nucleiResult,
      status: "completed",
    });

    // 🔥 Trigger AI otomatis
    await fetch("http://localhost:3000/api/analyze", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ scanId: scanRef.id }),
    });

    return NextResponse.json({ success: true });
  } catch (error: any) {
    console.error("SCAN ERROR:", error);
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}
