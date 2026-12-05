"use client";

export default function LogoutButton() {
  return (
    <button
      className="adm-btn ghost"
      onClick={async () => {
        await fetch("/api/admin/logout", { method: "POST" });
        window.location.href = "/admin/login";
      }}
    >
      Sair
    </button>
  );
}
