using System.Diagnostics;
using System.Drawing;
using System.Reflection;
using System.Windows.Forms;
using Microsoft.Web.WebView2.Core;
using Microsoft.Web.WebView2.WinForms;

namespace LahmacunTubeDesktop;

internal static class Program
{
    [STAThread]
    private static void Main()
    {
        ApplicationConfiguration.Initialize();
        Application.Run(new MainForm());
    }
}

internal sealed class MainForm : Form
{
    private readonly WebView2 _webView;
    private FormWindowState _prevWindowState = FormWindowState.Normal;
    private FormBorderStyle _prevBorderStyle = FormBorderStyle.Sizable;

    public MainForm()
    {
        Text = "LahmacunTube";
        Width = 1360;
        Height = 860;
        MinimumSize = new Size(420, 560);
        StartPosition = FormStartPosition.CenterScreen;
        BackColor = Color.FromArgb(18, 18, 18);

        var asm = Assembly.GetExecutingAssembly();
        using (var icoStream = asm.GetManifestResourceStream("app.ico"))
        {
            if (icoStream != null)
            {
                Icon = new Icon(icoStream);
            }
        }

        _webView = new WebView2
        {
            Dock = DockStyle.Fill,
            DefaultBackgroundColor = Color.FromArgb(18, 18, 18),
        };
        Controls.Add(_webView);

        Load += async (_, _) => await InitAsync();
    }

    private static string ExtractEmbeddedWebAssets()
    {
        var baseDir = Path.Combine(
            Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData),
            "LahmacunTube",
            "www-v1"
        );
        Directory.CreateDirectory(baseDir);

        var asm = Assembly.GetExecutingAssembly();
        const string prefix = "LahmacunTubeDesktop.web.";
        // Known subfolders in dist-web
        var knownSubdirs = new[] { "media." };

        foreach (var resName in asm.GetManifestResourceNames())
        {
            if (!resName.StartsWith(prefix, StringComparison.Ordinal)) continue;
            var rel = resName.Substring(prefix.Length);
            string outPath;
            var matchedSub = knownSubdirs.FirstOrDefault(s => rel.StartsWith(s, StringComparison.Ordinal));
            if (matchedSub != null)
            {
                var subFolder = matchedSub.TrimEnd('.');
                var fileName = rel.Substring(matchedSub.Length);
                var subDirPath = Path.Combine(baseDir, subFolder);
                Directory.CreateDirectory(subDirPath);
                outPath = Path.Combine(subDirPath, fileName);
            }
            else
            {
                outPath = Path.Combine(baseDir, rel);
            }

            using var s = asm.GetManifestResourceStream(resName);
            if (s == null) continue;
            using var fs = File.Create(outPath);
            s.CopyTo(fs);
        }

        return baseDir;
    }

    private async Task InitAsync()
    {
        try
        {
            var wwwDir = ExtractEmbeddedWebAssets();
            var userDataDir = Path.Combine(
                Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData),
                "LahmacunTube",
                "WebView2Data"
            );
            var env = await CoreWebView2Environment.CreateAsync(null, userDataDir);
            await _webView.EnsureCoreWebView2Async(env);

            _webView.CoreWebView2.Settings.AreDefaultContextMenusEnabled = true;
            _webView.CoreWebView2.Settings.IsStatusBarEnabled = false;

            _webView.CoreWebView2.SetVirtualHostNameToFolderMapping(
                "app.lahmacuntube.local",
                wwwDir,
                CoreWebView2HostResourceAccessKind.Allow
            );

            _webView.CoreWebView2.NewWindowRequested += (_, args) =>
            {
                args.Handled = true;
                if (!string.IsNullOrWhiteSpace(args.Uri))
                {
                    try
                    {
                        Process.Start(new ProcessStartInfo(args.Uri) { UseShellExecute = true });
                    }
                    catch { }
                }
            };

            _webView.CoreWebView2.ContainsFullScreenElementChanged += (_, _) =>
            {
                if (_webView.CoreWebView2.ContainsFullScreenElement)
                {
                    _prevWindowState = WindowState;
                    _prevBorderStyle = FormBorderStyle;
                    FormBorderStyle = FormBorderStyle.None;
                    WindowState = FormWindowState.Maximized;
                }
                else
                {
                    FormBorderStyle = _prevBorderStyle;
                    WindowState = _prevWindowState;
                }
            };

            _webView.CoreWebView2.Navigate("https://app.lahmacuntube.local/index.html");
        }
        catch (Exception ex)
        {
            MessageBox.Show(
                "WebView2 başlatılamadı, canlı web sürümü tarayıcıda açılıyor:\n" + ex.Message,
                "LahmacunTube",
                MessageBoxButtons.OK,
                MessageBoxIcon.Information
            );
            Process.Start(new ProcessStartInfo("https://ormanabi.github.io/LahmacunTube/") { UseShellExecute = true });
            Close();
        }
    }
}
