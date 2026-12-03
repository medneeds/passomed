# Instâncias do PassoMed

O PassoMed é a plataforma white label. Cada contrato institucional que já tinha
sistema próprio entra aqui como uma instância: código em `instances/<nome>/`,
projeto próprio na Vercel, banco próprio e subdomínio `<nome>.passomed.com.br`.

| Instância | Origem | Subdomínio | Situação |
|-----------|--------|------------|----------|
| hapmap | medneeds/hapvidinha (Lovable), commit c539449 de 02/12/2026 | hapmap.passomed.com.br | Código trazido e compilando; falta publicar |

## Roteiro de migração (repetir para cada empresa)

1. [x] Copiar o código para `instances/<nome>/`, sem o `.env` de produção.
2. [x] `vercel.json` da instância (instalação pelas versões do `bun.lock`, SPA, cabeçalhos, sem indexação).
3. [ ] Repositório privado antes do primeiro push.
4. [ ] Projeto na Vercel com Root Directory `instances/<nome>` e variáveis `VITE_SUPABASE_*` do banco de TESTE.
5. [ ] Banco de teste: aplicar `supabase/migrations` e `drizzle/migrations`, publicar as edge functions, dados fictícios.
6. [ ] DNS: CNAME do subdomínio para a Vercel e domínio adicionado ao projeto.
7. [ ] Validação com a equipe no ambiente de teste.
8. [ ] Virada: exportar o banco de produção da origem, importar, trocar as variáveis, congelar a origem.
9. [ ] Desligar o projeto na Lovable.

Regra: o ambiente de teste nunca aponta para o banco de produção da origem.
