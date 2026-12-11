import { describe, expect, it } from "vitest";
import { formatCpf, isValidCpf, parseBirthDate, parseSheet, resolveDepartments, resolveRole } from "./userImport";

const HEADER = ["Nome completo", "CPF", "Data de nascimento", "E-mail", "Telefone", "CRM", "UF do CRM", "Hospital", "Papel", "Setores"];

describe("userImport", () => {
  it("valida CPF pelos dígitos verificadores", () => {
    expect(isValidCpf("529.982.247-25")).toBe(true);
    expect(isValidCpf("52998224725")).toBe(true);
    expect(isValidCpf("529.982.247-26")).toBe(false);
    expect(isValidCpf("111.111.111-11")).toBe(false);
    expect(isValidCpf("123")).toBe(false);
    expect(formatCpf("52998224725")).toBe("529.982.247-25");
  });

  it("lê datas em formato brasileiro, ISO e número de série do Excel", () => {
    expect(parseBirthDate("17/05/1988")).toBe("1988-05-17");
    expect(parseBirthDate("1988-05-17")).toBe("1988-05-17");
    expect(parseBirthDate(32280)).toBe("1988-05-17");
    expect(parseBirthDate(new Date(Date.UTC(1988, 4, 17)))).toBe("1988-05-17");
    expect(parseBirthDate("31/02/1988")).toBeNull();
    expect(parseBirthDate("ontem")).toBeNull();
  });

  it("reconhece papel e setores como a pessoa escreve", () => {
    expect(resolveRole("Médico Assistente")?.value).toBe("medico");
    expect(resolveRole("coordenador médico")?.value).toBe("admin");
    expect(resolveRole("diretor")).toBeNull();
    expect(resolveDepartments("UTI, UE Adulto").departments).toEqual(["UTI", "URGÊNCIA E EMERGÊNCIA ADULTO"]);
    expect(resolveDepartments("UTI; cozinha").unknown).toEqual(["cozinha"]);
  });

  it("monta as linhas, ignora o exemplo e as linhas em branco, e aponta os erros", () => {
    const { rows, missingColumns } = parseSheet([
      HEADER,
      ["EXEMPLO: Maria José da Silva (apague esta linha)", "529.982.247-25", "17/05/1988", "", "", "", "", "Hospital Guarás", "Médico assistente", "UTI"],
      ["Maria José da Silva", "529.982.247-25", "17/05/1988", "Maria@Exemplo.com", "(98) 99999-0000", "12345", "ma", "Hospital Guarás", "Médico assistente", "UTI"],
      ["", "", "", "", "", "", "", "", "", ""],
      ["João", "123.456.789-00", "99/99/9999", "x", "", "", "ZZ", "Outro Hospital", "Diretor", "cozinha"],
      ["Ana Souza Lima", 52998224725, 32280, "", "", "", "", "", "Médico rotineiro", ""],
    ], "Hospital Guarás");
    expect(missingColumns).toEqual([]);
    expect(rows.map((row) => row.line)).toEqual([3, 5, 6]);
    expect(rows[0].errors).toEqual([]);
    expect(rows[0].data).toMatchObject({ full_name: "Maria José da Silva", cpf: "52998224725", birth_date: "1988-05-17", email: "maria@exemplo.com", crm_state: "MA", role: "medico", departments: ["UTI"] });
    expect(rows[1].errors.length).toBeGreaterThanOrEqual(6);
    expect(rows[2].errors).toEqual(["CPF repetido (linha 3)"]);
    expect(rows[2].data.role).toBe("rotineiro");
  });

  it("avisa quando falta coluna obrigatória", () => {
    expect(parseSheet([["Nome completo", "E-mail"], ["Maria Silva", ""]], "X").missingColumns).toEqual(["CPF", "Data de nascimento", "Papel"]);
  });
});
