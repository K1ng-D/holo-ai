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

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/**
 * Path langsung ke tools di VPS/local.
 *
 * Cek path dengan:
 * which whatweb
 * which nuclei
 */
const WHATWEB_BIN = "/usr/bin/whatweb";
const NUCLEI_BIN = "/root/go/bin/nuclei";

function isValidUrl(url: string) {
  try {
    const parsed = new URL(url);
    return parsed.protocol === "http:" || parsed.protocol === "https:";
  } catch {
    return false;
  }
}

function runCommand(
  command: string,
  args: string[],
  timeoutMs = 180000,
): Promise<string> {
  return new Promise((resolve, reject) => {
    console.log("====================================");
    console.log("RUN COMMAND:");
    console.log(command, args.join(" "));
    console.log("====================================");

    const child = spawn(command, args, {
      shell: false,
      env: process.env,
    });

    let output = "";
    let finished = false;

    const timer = setTimeout(() => {
      if (finished) return;

      finished = true;
      child.kill("SIGTERM");

      const timeoutMessage = `Command timeout after ${
        timeoutMs / 1000
      }s: ${command} ${args.join(" ")}`;

      console.error("COMMAND TIMEOUT:", timeoutMessage);

      resolve(output || timeoutMessage);
    }, timeoutMs);

    child.stdout.on("data", (data) => {
      const text = data.toString();
      output += text;
      console.log("STDOUT:", text);
    });

    child.stderr.on("data", (data) => {
      const text = data.toString();
      output += text;
      console.error("STDERR:", text);
    });

    child.on("close", (code) => {
      if (finished) return;

      finished = true;
      clearTimeout(timer);

      console.log("COMMAND CLOSED WITH CODE:", code);

      resolve(output);
    });

    child.on("error", (err) => {
      if (finished) return;

      finished = true;
      clearTimeout(timer);

      console.error("COMMAND ERROR:", err);

      reject(err);
    });
  });
}

function runWhatWeb(url: string): Promise<string> {
  /**
   * Sama seperti menjalankan terminal:
   * /usr/bin/whatweb -v https://example.com
   */
  return runCommand(WHATWEB_BIN, ["-v", url], 120000);
}

function runNuclei(url: string): Promise<string> {
  /**
   * Sama seperti menjalankan terminal:
   * /root/go/bin/nuclei -u https://example.com
   */
  return runCommand(NUCLEI_BIN, ["-u", url], 300000);
}

export async function POST(req: Request) {
  let scanId: string | null = null;

  try {
    console.log("SCAN API HIT");

    const body = await req.json();
    console.log("REQUEST BODY:", body);

    const { targetId, targetUrl, scanType } = body;

    if (!targetId || !targetUrl) {
      console.error("VALIDATION ERROR: targetId atau targetUrl kosong");

      return NextResponse.json(
        { error: "targetId dan targetUrl wajib diisi." },
        { status: 400 },
      );
    }

    if (!isValidUrl(targetUrl)) {
      console.error("VALIDATION ERROR: URL tidak valid", targetUrl);

      return NextResponse.json(
        { error: "Target URL tidak valid. Gunakan http:// atau https://." },
        { status: 400 },
      );
    }

    if (scanType !== "fingerprint" && scanType !== "full") {
      console.error("VALIDATION ERROR: scanType tidak valid", scanType);

      return NextResponse.json(
        { error: "scanType tidak valid." },
        { status: 400 },
      );
    }

    console.log("CREATE SCAN DOCUMENT");

    const scanRef = await addDoc(collection(db, "scans"), {
      targetId,
      targetUrl,
      scanType,
      status: "processing",
      progress: 0,
      whatwebResult: "",
      nucleiResult: "",
      error: "",
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });

    scanId = scanRef.id;

    console.log("SCAN DOCUMENT CREATED:", scanRef.id);

    console.log("START WHATWEB");
    const whatwebResult = await runWhatWeb(targetUrl);
    console.log("WHATWEB DONE");

    await updateDoc(doc(db, "scans", scanRef.id), {
      progress: scanType === "full" ? 50 : 100,
      whatwebResult,
      updatedAt: serverTimestamp(),
    });

    console.log("WHATWEB RESULT SAVED TO FIRESTORE");

    let nucleiResult = "";

    if (scanType === "full") {
      console.log("START NUCLEI");
      nucleiResult = await runNuclei(targetUrl);
      console.log("NUCLEI DONE");
    } else {
      console.log("SKIP NUCLEI BECAUSE SCAN TYPE IS FINGERPRINT");
    }

    await updateDoc(doc(db, "scans", scanRef.id), {
      progress: 100,
      nucleiResult,
      status: "completed",
      updatedAt: serverTimestamp(),
    });

    console.log("SCAN COMPLETED:", scanRef.id);

    // 🔥 Trigger AI otomatis
    console.log("TRIGGER ANALYZE API");

    const analyzeRes = await fetch("http://localhost:2026/api/analyze", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ scanId: scanRef.id }),
    });

    console.log("ANALYZE STATUS:", analyzeRes.status);

    if (!analyzeRes.ok) {
      const analyzeText = await analyzeRes.text().catch(() => "");
      console.error("ANALYZE ERROR RESPONSE:", analyzeText);
    }

    return NextResponse.json({
      success: true,
      scanId: scanRef.id,
    });
  } catch (error: any) {
    console.error("SCAN ERROR:", error);

    if (scanId) {
      try {
        await updateDoc(doc(db, "scans", scanId), {
          status: "failed",
          progress: 100,
          error: error?.message || "Unknown scan error",
          updatedAt: serverTimestamp(),
        });
      } catch (updateError) {
        console.error("FAILED TO UPDATE SCAN ERROR TO FIRESTORE:", updateError);
      }
    }

    return NextResponse.json(
      {
        error: error?.message || "Gagal menjalankan scan.",
      },
      { status: 500 },
    );
  }
}
