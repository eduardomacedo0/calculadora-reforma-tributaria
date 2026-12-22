import com.sun.net.httpserver.HttpExchange;
import com.sun.net.httpserver.HttpServer;

import java.io.IOException;
import java.io.InputStream;
import java.io.OutputStream;
import java.net.InetSocketAddress;
import java.net.URI;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.nio.file.Files;
import java.nio.file.Path;
import java.time.Duration;
import java.util.Map;
import java.util.Set;
import java.util.concurrent.Executors;

/**
 * Servidor da Calculadora do Empresário.
 *
 * - Serve a interface web da pasta ./web
 * - Repassa as chamadas /api/... para a API oficial da calculadora (padrão: http://localhost:8080)
 *
 * Uso:  java Servidor.java [porta] [urlDaApi]
 * Ex.:  java Servidor.java 8090 http://localhost:8080
 */
public class Servidor {

    private static final Map<String, String> TIPOS = Map.of(
            "html", "text/html; charset=utf-8",
            "css", "text/css; charset=utf-8",
            "js", "text/javascript; charset=utf-8",
            "json", "application/json; charset=utf-8",
            "svg", "image/svg+xml",
            "png", "image/png",
            "ico", "image/x-icon");

    // Cabeçalhos que não devem ser repassados (o HttpClient/HttpServer os controlam)
    private static final Set<String> CABECALHOS_BLOQUEADOS = Set.of(
            "connection", "content-length", "host", "transfer-encoding", "upgrade",
            "keep-alive", "expect", "te", "trailer", "proxy-connection");

    public static void main(String[] args) throws IOException {
        int porta = args.length > 0 ? Integer.parseInt(args[0]) : 8090;
        String api = (args.length > 1 ? args[1] : "http://localhost:8080").replaceAll("/+$", "");
        Path raiz = Path.of("web").toAbsolutePath().normalize();
        if (!Files.isDirectory(raiz)) {
            System.err.println("Pasta 'web' não encontrada em " + raiz + ". Execute a partir da pasta calculadora-empresario.");
            System.exit(1);
        }

        HttpClient cliente = HttpClient.newBuilder().connectTimeout(Duration.ofSeconds(5)).build();
        HttpServer servidor = HttpServer.create(new InetSocketAddress("127.0.0.1", porta), 0);
        servidor.setExecutor(Executors.newVirtualThreadPerTaskExecutor());

        servidor.createContext("/api/", troca -> {
            try {
                repassar(troca, cliente, api);
            } catch (Exception e) {
                responderErro(troca, 502, "Não foi possível falar com a API da calculadora em " + api
                        + ". Verifique se ela está em execução. (" + e.getClass().getSimpleName() + ")");
            } finally {
                troca.close();
            }
        });

        servidor.createContext("/", troca -> {
            try {
                servirArquivo(troca, raiz);
            } catch (Exception e) {
                responderErro(troca, 500, "Erro interno: " + e.getMessage());
            } finally {
                troca.close();
            }
        });

        servidor.start();
        System.out.println("Calculadora do Empresário em http://localhost:" + porta + "  (API: " + api + ")");
    }

    private static void repassar(HttpExchange troca, HttpClient cliente, String api) throws Exception {
        URI original = troca.getRequestURI();
        String destino = api + original.getRawPath() + (original.getRawQuery() != null ? "?" + original.getRawQuery() : "");
        byte[] corpo = troca.getRequestBody().readAllBytes();

        HttpRequest.Builder req = HttpRequest.newBuilder(URI.create(destino))
                .timeout(Duration.ofSeconds(120))
                .method(troca.getRequestMethod(), corpo.length == 0
                        ? HttpRequest.BodyPublishers.noBody()
                        : HttpRequest.BodyPublishers.ofByteArray(corpo));
        troca.getRequestHeaders().forEach((nome, valores) -> {
            if (!CABECALHOS_BLOQUEADOS.contains(nome.toLowerCase())) {
                valores.forEach(v -> req.header(nome, v));
            }
        });

        HttpResponse<byte[]> resp = cliente.send(req.build(), HttpResponse.BodyHandlers.ofByteArray());
        resp.headers().map().forEach((nome, valores) -> {
            if (!CABECALHOS_BLOQUEADOS.contains(nome.toLowerCase()) && !nome.startsWith(":")) {
                troca.getResponseHeaders().put(nome, valores);
            }
        });
        byte[] dados = resp.body();
        troca.sendResponseHeaders(resp.statusCode(), dados.length == 0 ? -1 : dados.length);
        if (dados.length > 0) {
            try (OutputStream out = troca.getResponseBody()) {
                out.write(dados);
            }
        }
    }

    private static void servirArquivo(HttpExchange troca, Path raiz) throws IOException {
        if (!"GET".equals(troca.getRequestMethod()) && !"HEAD".equals(troca.getRequestMethod())) {
            responderErro(troca, 405, "Método não permitido");
            return;
        }
        String caminho = troca.getRequestURI().getPath();
        if (caminho.equals("/")) caminho = "/index.html";
        Path arquivo = raiz.resolve(caminho.substring(1)).normalize();
        if (!arquivo.startsWith(raiz) || !Files.isRegularFile(arquivo)) {
            responderErro(troca, 404, "Arquivo não encontrado");
            return;
        }
        String nome = arquivo.getFileName().toString();
        String ext = nome.contains(".") ? nome.substring(nome.lastIndexOf('.') + 1) : "";
        troca.getResponseHeaders().set("Content-Type", TIPOS.getOrDefault(ext, "application/octet-stream"));
        troca.getResponseHeaders().set("Cache-Control", "no-cache");
        long tamanho = Files.size(arquivo);
        troca.sendResponseHeaders(200, "HEAD".equals(troca.getRequestMethod()) ? -1 : tamanho);
        if (!"HEAD".equals(troca.getRequestMethod())) {
            try (InputStream in = Files.newInputStream(arquivo); OutputStream out = troca.getResponseBody()) {
                in.transferTo(out);
            }
        }
    }

    private static void responderErro(HttpExchange troca, int status, String mensagem) {
        try {
            byte[] dados = ("{\"status\":" + status + ",\"title\":\"" + mensagem.replace("\"", "'") + "\"}")
                    .getBytes(java.nio.charset.StandardCharsets.UTF_8);
            troca.getResponseHeaders().set("Content-Type", "application/json; charset=utf-8");
            troca.sendResponseHeaders(status, dados.length);
            try (OutputStream out = troca.getResponseBody()) {
                out.write(dados);
            }
        } catch (IOException ignorada) {
            // conexão já encerrada
        }
    }
}
