import { describe, expect, it, beforeEach, vi } from "vitest";
import { act, createElement } from "react";
import { createRoot, type Root } from "react-dom/client";
import { clearDraft, readDraft, useAutoDraft, writeDraft } from "@/hooks/useAutoDraft";

vi.mock("sonner", () => ({ toast: { info: vi.fn() } }));
(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

/** Monta o hook num componente mínimo (sem dependências extras de teste). */
function renderHook<P>(hook: (props: P) => unknown, opts?: { initialProps?: P }) {
  const el = document.createElement("div");
  let root: Root;
  const Comp = (props: { p: P }) => { hook(props.p); return null; };
  act(() => { root = createRoot(el); root.render(createElement(Comp, { p: opts?.initialProps as P })); });
  return {
    rerender: (p: P) => act(() => root.render(createElement(Comp, { p }))),
    unmount: () => act(() => root.unmount()),
  };
}

describe("rascunho automático da implantação", () => {
  beforeEach(() => { localStorage.clear(); vi.useFakeTimers(); });

  it("guarda, lê e apaga por chave", () => {
    writeDraft("marca:1", { a: 1 });
    expect(readDraft("marca:1")).toEqual({ a: 1 });
    clearDraft("marca:1");
    expect(readDraft("marca:1")).toBeNull();
  });

  it("não grava nada antes de a pessoa mexer", () => {
    renderHook(() => useAutoDraft("marca:2", { nome: "" }, { ready: true, onRestore: () => {} }));
    act(() => { vi.advanceTimersByTime(1000); });
    expect(readDraft("marca:2")).toBeNull();
  });

  it("grava o que foi digitado e restaura ao voltar", () => {
    const { rerender, unmount } = renderHook(({ v }) => useAutoDraft("marca:3", v, { ready: true, onRestore: () => {} }), { initialProps: { v: { nome: "" } } });
    rerender({ v: { nome: "HOSPITAL X" } });
    act(() => { vi.advanceTimersByTime(500); });
    expect(readDraft("marca:3")).toEqual({ nome: "HOSPITAL X" });
    unmount();
    const onRestore = vi.fn();
    renderHook(() => useAutoDraft("marca:3", { nome: "" }, { ready: true, onRestore }));
    expect(onRestore).toHaveBeenCalledWith({ nome: "HOSPITAL X" });
  });

  it("só aplica o rascunho depois que os dados do banco chegaram", () => {
    writeDraft("contrato:4", { leitos: "12" });
    const onRestore = vi.fn();
    const { rerender } = renderHook(({ ready }) => useAutoDraft("contrato:4", { leitos: "0" }, { ready, onRestore }), { initialProps: { ready: false } });
    expect(onRestore).not.toHaveBeenCalled();
    rerender({ ready: true });
    expect(onRestore).toHaveBeenCalledWith({ leitos: "12" });
  });

  it("apaga o rascunho quando o formulário volta a ficar vazio", () => {
    const isEmpty = (v: { nome: string }) => !v.nome;
    const { rerender } = renderHook(({ v }) => useAutoDraft("unidade:nova", v, { ready: true, onRestore: () => {}, isEmpty }), { initialProps: { v: { nome: "" } } });
    rerender({ v: { nome: "UPA" } });
    act(() => { vi.advanceTimersByTime(500); });
    expect(readDraft("unidade:nova")).toEqual({ nome: "UPA" });
    rerender({ v: { nome: "" } });
    act(() => { vi.advanceTimersByTime(500); });
    expect(readDraft("unidade:nova")).toBeNull();
  });
});
