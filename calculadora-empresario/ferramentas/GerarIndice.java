import java.nio.charset.StandardCharsets;
import java.nio.file.Files;
import java.nio.file.Path;
import java.sql.Connection;
import java.sql.DriverManager;
import java.sql.PreparedStatement;
import java.sql.ResultSet;
import java.time.LocalDate;
import java.util.ArrayList;
import java.util.List;
import java.util.Map;
import java.util.TreeMap;

/**
 * Gera web/dados/indice.json a partir do banco da calculadora oficial.
 *
 * O índice permite que a interface encontre produtos e serviços pelo nome (ex.: "camisa"),
 * porque traz todos os níveis da hierarquia do NCM e da NBS (capítulo, posição, subposição...),
 * e não só a descrição final de cada código. Também traz, para cada classificação tributária
 * com benefício, os códigos (prefixos) de NCM/NBS a que ela se aplica, para sugerir benefícios.
 *
 * Uso (na pasta calculadora-empresario):
 *   java -cp "%USERPROFILE%\.m2\repository\org\xerial\sqlite-jdbc\3.53.4.0\sqlite-jdbc-3.53.4.0.jar" ferramentas\GerarIndice.java
 * (o script ferramentas\gerar-indice.ps1 já faz isso)
 */
public class GerarIndice {

    public static void main(String[] args) throws Exception {
        Path banco = Path.of(args.length > 0 ? args[0] : "../calculadora-rtc-regime-regular/calculadora/db/calculadora-pro.db");
        Path saida = Path.of(args.length > 1 ? args[1] : "web/dados/indice.json");
        String hoje = LocalDate.now().toString();
        if (!Files.exists(banco)) throw new IllegalStateException("Banco não encontrado: " + banco.toAbsolutePath());

        try (Connection c = DriverManager.getConnection("jdbc:sqlite:file:" + banco.toAbsolutePath() + "?mode=ro")) {
            Map<String, String> ncm = lerCodigos(c, "SELECT NCM_CD, NCM_DESCRICAO FROM NCM WHERE NCM_FIM_VIGENCIA IS NULL OR NCM_FIM_VIGENCIA >= ?", hoje);
            Map<String, String> nbs = lerCodigos(c, "SELECT NBS_CD, NBS_DESCRICAO FROM NBS WHERE NBS_FIM_VIGENCIA IS NULL OR NBS_FIM_VIGENCIA >= ?", hoje);
            Map<String, List<String>> benefNcm = lerAplicaveis(c,
                    "SELECT CT.CLTR_CD, A.NCMA_NCM_CD FROM NCM_APLICAVEL A JOIN CLASSIFICACAO_TRIBUTARIA CT ON CT.CLTR_ID = A.NCMA_CLTR_ID "
                            + "WHERE A.NCMA_FIM_VIGENCIA IS NULL OR A.NCMA_FIM_VIGENCIA >= ?", hoje);
            Map<String, List<String>> benefNbs = lerAplicaveis(c,
                    "SELECT CT.CLTR_CD, A.NBSA_NBS_CD FROM NBS_APLICAVEL A JOIN CLASSIFICACAO_TRIBUTARIA CT ON CT.CLTR_ID = A.NBSA_CLTR_ID "
                            + "WHERE A.NBSA_FIM_VIGENCIA IS NULL OR A.NBSA_FIM_VIGENCIA >= ?", hoje);

            StringBuilder sb = new StringBuilder();
            sb.append("{\"gerado\":").append(json(hoje));
            sb.append(",\"ncm\":").append(jsonMapa(ncm));
            sb.append(",\"nbs\":").append(jsonMapa(nbs));
            sb.append(",\"beneficiosNcm\":").append(jsonListas(benefNcm));
            sb.append(",\"beneficiosNbs\":").append(jsonListas(benefNbs));
            sb.append("}");
            Files.createDirectories(saida.toAbsolutePath().getParent());
            Files.writeString(saida, sb, StandardCharsets.UTF_8);
            System.out.printf("Índice gerado em %s: %d códigos NCM, %d códigos NBS, %d classificações com NCM, %d com NBS (%d KB)%n",
                    saida, ncm.size(), nbs.size(), benefNcm.size(), benefNbs.size(), Files.size(saida) / 1024);
        }
    }

    private static Map<String, String> lerCodigos(Connection c, String sql, String hoje) throws Exception {
        Map<String, String> m = new TreeMap<>();
        try (PreparedStatement ps = c.prepareStatement(sql)) {
            ps.setString(1, hoje);
            try (ResultSet rs = ps.executeQuery()) {
                while (rs.next()) {
                    String desc = rs.getString(2)
                            .replaceAll("(?i)<sup>\\s*2\\s*</sup>", "²")
                            .replaceAll("(?i)<sup>\\s*3\\s*</sup>", "³")
                            .replaceAll("<[^>]+>", "")
                            .replaceAll("^[-\\s]+", "")
                            .replaceAll("\\s+", " ")
                            .trim();
                    m.put(rs.getString(1).trim(), desc);
                }
            }
        }
        return m;
    }

    private static Map<String, List<String>> lerAplicaveis(Connection c, String sql, String hoje) throws Exception {
        Map<String, List<String>> m = new TreeMap<>();
        try (PreparedStatement ps = c.prepareStatement(sql)) {
            ps.setString(1, hoje);
            try (ResultSet rs = ps.executeQuery()) {
                while (rs.next()) {
                    List<String> l = m.computeIfAbsent(rs.getString(1), k -> new ArrayList<>());
                    String cod = rs.getString(2).trim();
                    if (!l.contains(cod)) l.add(cod);
                }
            }
        }
        return m;
    }

    private static String json(String s) {
        StringBuilder sb = new StringBuilder("\"");
        for (char ch : s.toCharArray()) {
            switch (ch) {
                case '"' -> sb.append("\\\"");
                case '\\' -> sb.append("\\\\");
                case '\n', '\r', '\t' -> sb.append(' ');
                default -> { if (ch < 0x20) sb.append(' '); else sb.append(ch); }
            }
        }
        return sb.append('"').toString();
    }

    private static String jsonMapa(Map<String, String> m) {
        StringBuilder sb = new StringBuilder("{");
        m.forEach((k, v) -> sb.append(sb.length() > 1 ? "," : "").append(json(k)).append(':').append(json(v)));
        return sb.append('}').toString();
    }

    private static String jsonListas(Map<String, List<String>> m) {
        StringBuilder sb = new StringBuilder("{");
        m.forEach((k, v) -> {
            sb.append(sb.length() > 1 ? "," : "").append(json(k)).append(":[");
            for (int i = 0; i < v.size(); i++) sb.append(i > 0 ? "," : "").append(json(v.get(i)));
            sb.append(']');
        });
        return sb.append('}').toString();
    }
}
