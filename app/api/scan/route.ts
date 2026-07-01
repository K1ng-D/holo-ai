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
 * Command ini akan menjalankan tools langsung dari terminal VPS/local.
 *
 * Kalau di terminal kamu bisa:
 * whatweb --version
 * nuclei -version
 *
 * maka kode ini juga bisa jalan.
 *
 * Kalau PM2 tidak membaca command-nya, ganti menjadi path absolut:
 * const WHATWEB_BIN = "/usr/bin/whatweb";
 * const NUCLEI_BIN = "/usr/local/bin/nuclei";
 */
const WHATWEB_BIN = process.env.WHATWEB_BIN || "/usr/bin/whatweb";
const NUCLEI_BIN = process.env.NUCLEI_BIN || "/root/go/bin/nuclei";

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

      resolve(
        output ||
          `Command timeout after ${timeoutMs / 1000}s: ${command} ${args.join(
            " ",
          )}`,
      );
    }, timeoutMs);

    child.stdout.on("data", (data) => {
      output += data.toString();
    });

    child.stderr.on("data", (data) => {
      output += data.toString();
    });

    child.on("close", () => {
      if (finished) return;

      finished = true;
      clearTimeout(timer);
      resolve(output);
    });

    child.on("error", (err) => {
      if (finished) return;

      finished = true;
      clearTimeout(timer);
      reject(err);
    });
  });
}

function runWhatWeb(url: string): Promise<string> {
  return runCommand(WHATWEB_BIN, ["-v", url], 120000);
}

function runNuclei(url: string): Promise<string> {
  return runCommand(NUCLEI_BIN, ["-u", url], 300000);
}

export async function POST(req: Request) {
  let scanId: string | null = null;

  try {
    const { targetId, targetUrl, scanType } = await req.json();

    if (!targetId || !targetUrl) {
      return NextResponse.json(
        { error: "targetId dan targetUrl wajib diisi." },
        { status: 400 },
      );
    }

    if (!isValidUrl(targetUrl)) {
      return NextResponse.json(
        { error: "Target URL tidak valid. Gunakan http:// atau https://." },
        { status: 400 },
      );
    }

    if (scanType !== "fingerprint" && scanType !== "full") {
      return NextResponse.json(
        { error: "scanType tidak valid." },
        { status: 400 },
      );
    }

    const scanRef = await addDoc(collection(db, "scans"), {
      targetId,
      targetUrl,
      scanType,
      status: "processing",
      progress: 0,
      whatwebResult: "",
      nucleiResult: "",
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });

    scanId = scanRef.id;

    const whatwebResult = await runWhatWeb(targetUrl);

    await updateDoc(doc(db, "scans", scanRef.id), {
      progress: scanType === "full" ? 50 : 100,
      whatwebResult,
      updatedAt: serverTimestamp(),
    });

    let nucleiResult = "";

    if (scanType === "full") {
      nucleiResult = await runNuclei(targetUrl);
    }

    await updateDoc(doc(db, "scans", scanRef.id), {
      progress: 100,
      nucleiResult,
      status: "completed",
      updatedAt: serverTimestamp(),
    });

    // 🔥 Trigger AI otomatis
    await fetch("http://localhost:2026/api/analyze", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ scanId: scanRef.id }),
    });

    return NextResponse.json({
      success: true,
      scanId: scanRef.id,
    });
  } catch (error: any) {
    console.error("SCAN ERROR:", error);

    if (scanId) {
      await updateDoc(doc(db, "scans", scanId), {
        status: "failed",
        progress: 100,
        error: error?.message || "Unknown scan error",
        updatedAt: serverTimestamp(),
      });
    }

    return NextResponse.json(
      {
        error: error?.message || "Gagal menjalankan scan.",
      },
      { status: 500 },
    );
  }
}
