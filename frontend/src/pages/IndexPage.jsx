import { useState, useCallback } from "react";
import { Link } from "react-router-dom";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import {
  Copy,
  Download,
  BarChart2,
  ExternalLink,
  Check,
  Link2,
} from "lucide-react";
import { Button } from "../components/ui/button";
import { Input } from "../components/ui/input";
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
} from "../components/ui/card";
import { Badge } from "../components/ui/badge";
import { Separator } from "../components/ui/separator";
import { formatDistanceToNow } from "date-fns";
import API_URL from "../config/api";

export function IndexPage() {
  const [originalUrl, setOriginalUrl] = useState("");
  const [customSlug, setCustomSlug] = useState("");
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [expiresAt, setExpiresAt] = useState("");
  const [result, setResult] = useState(null);
  const [qrCode, setQrCode] = useState(null);
  const [showQr, setShowQr] = useState(false);
  const [copied, setCopied] = useState(false);
  const queryClient = useQueryClient();

  const createUrlMutation = useMutation({
    mutationFn: async (data) => {
      const response = await fetch(`${API_URL}/shorten`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(data),
      });

      const payload = await response.json().catch(() => ({}));
      if (!response.ok) {
        throw new Error(payload.error || "Failed to create short URL");
      }

      return payload;
    },
    onSuccess: (data) => {
      setResult(data.data);
      setQrCode(data.data.qrCode);
      setShowQr(false);
      queryClient.invalidateQueries({ queryKey: ["urls"] });
      toast.success("Short URL created successfully!");
    },
    onError: (error) => {
      toast.error(error.message);
    },
  });

  const handleSubmit = useCallback(
    (e) => {
      e.preventDefault();

      const trimmedUrl = originalUrl.trim();
      if (!trimmedUrl) {
        toast.error("Please enter a URL");
        return;
      }

      try {
        const parsed = new URL(trimmedUrl);
        if (parsed.protocol !== "http:" && parsed.protocol !== "https:") {
          toast.error("URL must start with http:// or https://");
          return;
        }
      } catch {
        toast.error("Please enter a valid URL (including http:// or https://)");
        return;
      }

      createUrlMutation.mutate({
        originalUrl: trimmedUrl,
        customSlug: customSlug.trim() || undefined,
        title: title.trim() || undefined,
        description: description.trim() || undefined,
        expiresAt: expiresAt || undefined,
      });
    },
    [originalUrl, customSlug, title, description, expiresAt, createUrlMutation],
  );

  const handleCopy = async () => {
    if (!result) return;

    try {
      await navigator.clipboard.writeText(result.shortUrl);
      setCopied(true);
      toast.success("Copied to clipboard!");
      setTimeout(() => setCopied(false), 2000);
    } catch {
      toast.error("Failed to copy");
    }
  };

  const handleDownloadQr = () => {
    if (!qrCode) return;

    const link = document.createElement("a");
    link.href = qrCode;
    link.download = `qr-${result?.shortCode}.png`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    toast.success("QR code downloaded!");
  };

  const resetForm = () => {
    setResult(null);
    setQrCode(null);
    setOriginalUrl("");
    setCustomSlug("");
    setTitle("");
    setDescription("");
    setExpiresAt("");
    setShowQr(false);
  };

  return (
    <div className="space-y-8">
      <section className="text-center">
        <h1 className="text-4xl md:text-5xl font-bold text-gray-900 dark:text-white mb-4">
          Shorten URLs. Track Clicks. Grow Smarter.
        </h1>
        <p className="text-xl text-gray-600 dark:text-gray-300 max-w-2xl mx-auto">
          Create short, memorable links and gain insights with real-time
          analytics. Free, fast, and reliable.
        </p>
      </section>

      <Card className="max-w-3xl mx-auto">
        <CardHeader>
          <CardTitle className="text-2xl">Create Short Link</CardTitle>
        </CardHeader>
        <CardContent>
          {!result ? (
            <form onSubmit={handleSubmit} className="space-y-4" noValidate>
              <div>
                <label
                  htmlFor="originalUrl"
                  className="block text-sm font-medium text-foreground mb-1.5"
                >
                  Long URL to shorten
                </label>
                <div className="relative">
                  <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none text-gray-400">
                    <svg
                      className="h-5 w-5"
                      fill="none"
                      stroke="currentColor"
                      viewBox="0 0 24 24"
                    >
                      <path
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        strokeWidth={2}
                        d="M13.828 10.172a4 4 0 00-5.656 0l-4 4a4 4 0 105.656 5.656l1.102-1.101m-.758-4.899a4 4 0 005.656 0l4-4a4 4 0 00-5.656-5.656l-1.1 1.1"
                      />
                    </svg>
                  </div>
                  <Input
                    id="originalUrl"
                    type="url"
                    placeholder="Paste your long URL here"
                    value={originalUrl}
                    onChange={(e) => setOriginalUrl(e.target.value)}
                    className="pl-10"
                    required
                    autoComplete="url"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <label
                    htmlFor="customSlug"
                    className="block text-sm font-medium text-foreground mb-1.5"
                  >
                    Custom slug (optional)
                  </label>
                  <div className="flex items-center rounded-md border border-input bg-background overflow-hidden focus-within:ring-2 focus-within:ring-ring focus-within:ring-offset-2 ring-offset-background">
                    <span className="bg-muted text-muted-foreground px-3 py-2 border-r border-input text-sm select-none shrink-0">
                      /
                    </span>
                    <input
                      id="customSlug"
                      type="text"
                      placeholder="custom-slug"
                      value={customSlug}
                      onChange={(e) => setCustomSlug(e.target.value)}
                      className="flex-1 h-10 bg-transparent px-3 py-2 text-sm placeholder:text-muted-foreground focus:outline-none min-w-0"
                      maxLength={20}
                      pattern="[a-zA-Z0-9_-]+"
                    />
                  </div>
                  <p className="text-xs text-muted-foreground mt-1">
                    3-20 characters: letters, numbers, hyphens, underscores
                  </p>
                </div>

                <div>
                  <label
                    htmlFor="title"
                    className="block text-sm font-medium text-foreground mb-1.5"
                  >
                    Link title (optional)
                  </label>
                  <Input
                    id="title"
                    type="text"
                    placeholder="Title for your link"
                    value={title}
                    onChange={(e) => setTitle(e.target.value)}
                    maxLength={200}
                  />
                  <p className="text-xs text-muted-foreground mt-1">
                    Add a title to easily identify this link
                  </p>
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <label
                    htmlFor="description"
                    className="block text-sm font-medium text-foreground mb-1.5"
                  >
                    Description (optional)
                  </label>
                  <Input
                    id="description"
                    type="text"
                    placeholder="Description for your link"
                    value={description}
                    onChange={(e) => setDescription(e.target.value)}
                    maxLength={500}
                  />
                  <p className="text-xs text-muted-foreground mt-1">
                    Optional notes about this destination
                  </p>
                </div>

                <div>
                  <label
                    htmlFor="expiresAt"
                    className="block text-sm font-medium text-foreground mb-1.5"
                  >
                    Expiration date (optional)
                  </label>
                  <Input
                    id="expiresAt"
                    type="datetime-local"
                    value={expiresAt}
                    onChange={(e) => setExpiresAt(e.target.value)}
                  />
                  <p className="text-xs text-muted-foreground mt-1">
                    Automatically disable link after this time
                  </p>
                </div>
              </div>

              <Button
                type="submit"
                className="w-full"
                size="lg"
                disabled={createUrlMutation.isPending}
              >
                <Link2 className="mr-2 h-4 w-4" />
                {createUrlMutation.isPending ? "Creating..." : "Shorten URL"}
              </Button>
            </form>
          ) : (
            <div className="space-y-6 animate-in fade-in slide-in-from-bottom-2">
              <div className="flex items-center justify-between">
                <h2 className="text-xl font-semibold">
                  Your Short Link is Ready!
                </h2>
                <Button variant="ghost" size="sm" onClick={resetForm}>
                  Create Another
                </Button>
              </div>

              <div className="space-y-4">
                <div className="flex items-center justify-between gap-2 p-4 bg-muted/50 border border-border rounded-lg">
                  <a
                    href={result.shortUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="text-lg font-semibold text-primary hover:underline break-all"
                  >
                    {result.shortUrl}
                  </a>
                </div>

                <div className="flex flex-wrap gap-2">
                  <Button onClick={handleCopy} variant="outline">
                    {copied ? (
                      <Check className="mr-2 h-4 w-4 text-emerald-500" />
                    ) : (
                      <Copy className="mr-2 h-4 w-4" />
                    )}
                    {copied ? "Copied!" : "Copy"}
                  </Button>
                  <Button onClick={handleDownloadQr} variant="outline">
                    <Download className="mr-2 h-4 w-4" />
                    QR Code
                  </Button>
                  <Button variant="outline" asChild>
                    <Link to={`/stats/${result.shortCode}`}>
                      <BarChart2 className="mr-2 h-4 w-4" />
                      Stats
                    </Link>
                  </Button>
                  <Button variant="outline" asChild>
                    <a
                      href={result.shortUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                    >
                      <ExternalLink className="mr-2 h-4 w-4" />
                      Open Short Link
                    </a>
                  </Button>
                </div>
              </div>

              <Separator />

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="space-y-2">
                  <p className="text-sm text-gray-500 dark:text-gray-400">
                    Original URL
                  </p>
                  <p className="text-sm text-gray-900 dark:text-white break-all">
                    {result.originalUrl}
                  </p>
                </div>
                <div className="space-y-2">
                  <p className="text-sm text-gray-500 dark:text-gray-400">
                    Created
                  </p>
                  <p className="text-sm text-gray-900 dark:text-white">
                    {formatDistanceToNow(new Date(result.createdAt), {
                      addSuffix: true,
                    })}
                  </p>
                </div>
              </div>

              {qrCode && (
                <div className="text-center">
                  <Button variant="outline" onClick={() => setShowQr(!showQr)}>
                    {showQr ? "Hide QR Code" : "Show QR Code"}
                  </Button>
                  {showQr && (
                    <div className="mt-4 flex justify-center">
                      <img
                        src={qrCode}
                        alt={`QR code for ${result.shortCode}`}
                        className="border rounded-lg p-2 bg-white dark:bg-gray-800"
                      />
                    </div>
                  )}
                </div>
              )}
            </div>
          )}
        </CardContent>
      </Card>

      <section className="text-center" aria-labelledby="features-heading">
        <h2
          id="features-heading"
          className="text-3xl font-bold text-gray-900 dark:text-white mb-4"
        >
          Why Choose URL Shortener?
        </h2>
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6 max-w-5xl mx-auto">
          {[
            {
              icon: (
                <svg
                  className="h-8 w-8"
                  fill="none"
                  stroke="currentColor"
                  viewBox="0 0 24 24"
                >
                  <path
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    strokeWidth={2}
                    d="M13 10V3L4 14h7v7l9-11h-7z"
                  />
                </svg>
              ),
              title: "Lightning Fast",
              description:
                "Global CDN ensures your links redirect in milliseconds, anywhere in the world.",
            },
            {
              icon: (
                <svg
                  className="h-8 w-8"
                  fill="none"
                  stroke="currentColor"
                  viewBox="0 0 24 24"
                >
                  <path
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    strokeWidth={2}
                    d="M9 19v-6a2 2 0 00-2-2H5a2 2 0 00-2 2v6a2 2 0 002 2h2a2 2 0 002-2zm0 0V9a2 2 0 012-2h2a2 2 0 012 2v10m-6 0a2 2 0 002 2h2a2 2 0 002-2m0 0V5a2 2 0 012-2h2a2 2 0 012 2v14a2 2 0 01-2 2h-2a2 2 0 01-2-2z"
                  />
                </svg>
              ),
              title: "Real-time Analytics",
              description:
                "Track clicks, geolocation, referrers, devices, and browsers with detailed dashboards.",
            },
            {
              icon: (
                <svg
                  className="h-8 w-8"
                  fill="none"
                  stroke="currentColor"
                  viewBox="0 0 24 24"
                >
                  <path
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    strokeWidth={2}
                    d="M12 10v6m0 0l-3-3m3 3l3-3m2 8H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z"
                  />
                </svg>
              ),
              title: "QR Codes Included",
              description:
                "Every short link automatically gets a QR code for easy offline sharing.",
            },
            {
              icon: (
                <svg
                  className="h-8 w-8"
                  fill="none"
                  stroke="currentColor"
                  viewBox="0 0 24 24"
                >
                  <path
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    strokeWidth={2}
                    d="M9 12l2 2 4-4m5.618-4.016A11.955 11.955 0 0112 2.944a11.955 11.955 0 01-8.618 3.04A12.02 12.02 0 003 9c0 5.591 3.824 10.29 9 11.622 5.176-1.332 9-6.03 9-11.622 0-1.042-.133-2.052-.382-3.016z"
                  />
                </svg>
              ),
              title: "Secure & Reliable",
              description:
                "HTTPS enforcement, spam protection, and 99.9% uptime guarantee.",
            },
            {
              icon: (
                <svg
                  className="h-8 w-8"
                  fill="none"
                  stroke="currentColor"
                  viewBox="0 0 24 24"
                >
                  <path
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    strokeWidth={2}
                    d="M8 12h16"
                  />
                  <path
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    strokeWidth={2}
                    d="M8 6h16"
                  />
                  <path
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    strokeWidth={2}
                    d="M8 18h16"
                  />
                </svg>
              ),
              title: "Custom Slugs",
              description:
                "Create branded, memorable links with your own custom keywords.",
            },
            {
              icon: (
                <svg
                  className="h-8 w-8"
                  fill="none"
                  stroke="currentColor"
                  viewBox="0 0 24 24"
                >
                  <path
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    strokeWidth={2}
                    d="M10 20l4-16m4 4l4 4-4 4M6 16l-4-4 4-4"
                  />
                </svg>
              ),
              title: "Developer API",
              description:
                "RESTful API for programmatic link creation and analytics access.",
            },
          ].map((feature, index) => (
            <Card key={index} className="text-center p-6">
              <div className="mx-auto w-16 h-16 rounded-xl bg-primary/10 flex items-center justify-center text-primary mb-4">
                {feature.icon}
              </div>
              <h3 className="text-lg font-semibold text-gray-900 dark:text-white mb-2">
                {feature.title}
              </h3>
              <p className="text-gray-600 dark:text-gray-300">
                {feature.description}
              </p>
            </Card>
          ))}
        </div>
      </section>

      <section
        id="api"
        className="bg-gray-50 dark:bg-gray-800 rounded-2xl p-8"
        aria-labelledby="api-heading"
      >
        <div className="max-w-4xl mx-auto">
          <h2
            id="api-heading"
            className="text-3xl font-bold text-gray-900 dark:text-white mb-4 text-center"
          >
            Developer API
          </h2>
          <p className="text-center text-gray-600 dark:text-gray-300 mb-8">
            Integrate URL shortening into your applications with our simple REST
            API.
          </p>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            {[
              {
                method: "POST",
                path: "/api/shorten",
                desc: "Create a new short URL",
                example: `curl -X POST ${window.location.origin}/api/shorten \\
  -H "Content-Type: application/json" \\
  -d '{"originalUrl": "https://example.com/very/long/url", "customSlug": "my-link"}'`,
              },
              {
                method: "GET",
                path: "/api/stats/:code",
                desc: "Get analytics for a short URL",
                example: `curl ${window.location.origin}/api/stats/abc123`,
              },
              {
                method: "GET",
                path: "/api/urls",
                desc: "List your created URLs",
                example: `curl ${window.location.origin}/api/urls`,
              },
            ].map((endpoint, index) => (
              <Card key={index} className="p-6">
                <div className="flex items-center gap-2 mb-3">
                  <Badge
                    variant={
                      endpoint.method === "POST"
                        ? "default"
                        : endpoint.method === "GET"
                          ? "secondary"
                          : "outline"
                    }
                  >
                    {endpoint.method}
                  </Badge>
                  <code className="font-mono text-sm bg-gray-100 dark:bg-gray-800 px-2 py-1 rounded">
                    {endpoint.path}
                  </code>
                </div>
                <p className="text-gray-600 dark:text-gray-300 mb-4">
                  {endpoint.desc}
                </p>
                <pre className="bg-gray-900 text-gray-100 p-4 rounded-lg overflow-x-auto text-sm">
                  <code>{endpoint.example}</code>
                </pre>
              </Card>
            ))}
          </div>
        </div>
      </section>
    </div>
  );
}

export default IndexPage;
