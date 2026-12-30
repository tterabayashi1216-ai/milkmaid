# 原画 assets/milkmaid.jpg を、人物・机・背景・小物に切り分けて assets/cut/ に書き出す（Windows PowerShell + ffmpeg）
$ErrorActionPreference = 'Stop'
$root = Split-Path $PSScriptRoot -Parent
Add-Type -ReferencedAssemblies System.Drawing -TypeDefinition @'
using System; using System.Collections.Generic; using System.Drawing; using System.Drawing.Drawing2D; using System.Drawing.Imaging; using System.Runtime.InteropServices;
public class Img { public int W,H; public byte[] D;
  public Img(int w,int h){W=w;H=h;D=new byte[w*h*4];}
  public static Img Load(string p){ using(var b0=new Bitmap(p)) using(var b=new Bitmap(b0.Width,b0.Height,PixelFormat.Format32bppArgb)){ using(var g=Graphics.FromImage(b)) g.DrawImage(b0,0,0,b0.Width,b0.Height); return From(b);} }
  public static Img From(Bitmap b){ var r=new Img(b.Width,b.Height); var d=b.LockBits(new Rectangle(0,0,b.Width,b.Height),ImageLockMode.ReadOnly,PixelFormat.Format32bppArgb); Marshal.Copy(d.Scan0,r.D,0,r.D.Length); b.UnlockBits(d); return r; }
  public void Save(string p){ using(var b=new Bitmap(W,H,PixelFormat.Format32bppArgb)){ var d=b.LockBits(new Rectangle(0,0,W,H),ImageLockMode.WriteOnly,PixelFormat.Format32bppArgb); Marshal.Copy(D,0,d.Scan0,D.Length); b.UnlockBits(d); b.Save(p,ImageFormat.Png);} }
}
public static class Cut {
  static int Cl(int v,int a,int b){return v<a?a:v>b?b:v;}
  static byte B(double v){return (byte)(v<0?0:v>255?255:v);}
  public static float[] Mask(int W,int H,int[] poly,int[] hole){ using(var b=new Bitmap(W,H,PixelFormat.Format32bppArgb)) using(var g=Graphics.FromImage(b)){ g.SmoothingMode=SmoothingMode.AntiAlias; var pa=new GraphicsPath(FillMode.Alternate); pa.AddClosedCurve(P(poly),0.15f); if(hole!=null&&hole.Length>0) pa.AddClosedCurve(P(hole),0.15f); g.FillPath(Brushes.White,pa); var im=Img.From(b); var m=new float[W*H]; for(int i=0;i<m.Length;i++) m[i]=im.D[i*4+3]/255f; return m; } }
  static PointF[] P(int[] a){var r=new PointF[a.Length/2];for(int i=0;i<r.Length;i++)r[i]=new PointF(a[i*2],a[i*2+1]);return r;}
  static float[] Box(float[] m,int W,int H,int r){ var t=new float[m.Length]; var o=new float[m.Length]; int n=2*r+1;
    for(int y=0;y<H;y++){float s=0;for(int x=-r;x<=r;x++)s+=m[y*W+Cl(x,0,W-1)];for(int x=0;x<W;x++){t[y*W+x]=s/n;s+=m[y*W+Cl(x+r+1,0,W-1)]-m[y*W+Cl(x-r,0,W-1)];}}
    for(int x=0;x<W;x++){float s=0;for(int y=-r;y<=r;y++)s+=t[Cl(y,0,H-1)*W+x];for(int y=0;y<H;y++){o[y*W+x]=s/n;s+=t[Cl(y+r+1,0,H-1)*W+x]-t[Cl(y-r,0,H-1)*W+x];}} return o; }
  // 手で置いた輪郭の近くだけ、内側と外側の色を見比べて境界を合わせ直す
  public static float[] Refine(Img s,float[] m,int band){ int W=s.W,H=s.H; var b=Box(m,W,H,band); var o=(float[])m.Clone(); int R=band+9;
    for(int y=0;y<H;y++)for(int x=0;x<W;x++){ float q=b[y*W+x]; if(q<0.02f||q>0.98f)continue;
      double fr=0,fg=0,fb=0,fn=0,br=0,bg=0,bb=0,bn=0; for(int j=-R;j<=R;j+=2){int yy=y+j;if(yy<0||yy>=H)continue;for(int i=-R;i<=R;i+=2){int xx=x+i;if(xx<0||xx>=W)continue;int k=yy*W+xx;float v=b[k];int c=k*4;if(v>0.97f){fr+=s.D[c+2];fg+=s.D[c+1];fb+=s.D[c];fn++;}else if(v<0.03f){br+=s.D[c+2];bg+=s.D[c+1];bb+=s.D[c];bn++;}}}
      if(fn<6||bn<6)continue; fr/=fn;fg/=fn;fb/=fn;br/=bn;bg/=bn;bb/=bn; int p=(y*W+x)*4; double dx=fr-br,dy=fg-bg,dz=fb-bb,L=dx*dx+dy*dy+dz*dz; if(L<900)continue;
      double t=((s.D[p+2]-br)*dx+(s.D[p+1]-bg)*dy+(s.D[p]-bb)*dz)/L; t=(t-0.5)*1.4+0.5+(q-0.5)*1.5; double trust=Math.Min(1,(L-900)/3000); o[y*W+x]=(float)(m[y*W+x]*(1-trust)+Math.Max(0,Math.Min(1,t))*trust); }
    o=Box(o,W,H,2); for(int i=0;i<o.Length;i++){ double v=(o[i]-0.5)*2.2+0.38; o[i]=(float)(v<0?0:v>1?1:v);} return Box(o,W,H,1); }
  // 切り抜き：縁の色は内側の色で置き換えて、元の背景色のにじみを消す
  public static Img Extract(Img s,float[] m,int x0,int y0,int w,int h){ var r=new Img(w,h); 
    for(int y=0;y<h;y++)for(int x=0;x<w;x++){int sx=x+x0,sy=y+y0;if(sx<0||sy<0||sx>=s.W||sy>=s.H)continue;int a=(sy*s.W+sx),p=(y*w+x)*4;Buffer.BlockCopy(s.D,a*4,r.D,p,3);r.D[p+3]=B(m[a]*255);} Bleed(r,10); return r; }
  public static void Bleed(Img r,int it){ int w=r.W,h=r.H; var ok=new bool[w*h]; for(int i=0;i<w*h;i++)ok[i]=r.D[i*4+3]>248;
    for(int k=0;k<it;k++){ var nk=(bool[])ok.Clone(); for(int y=0;y<h;y++)for(int x=0;x<w;x++){int i=y*w+x;if(ok[i])continue;int n=0,a=0,b=0,c=0;for(int j=-1;j<=1;j++)for(int l=-1;l<=1;l++){int yy=y+j,xx=x+l;if(yy<0||xx<0||yy>=h||xx>=w)continue;int q=yy*w+xx;if(!ok[q])continue;n++;a+=r.D[q*4];b+=r.D[q*4+1];c+=r.D[q*4+2];}if(n>0){r.D[i*4]=(byte)(a/n);r.D[i*4+1]=(byte)(b/n);r.D[i*4+2]=(byte)(c/n);nk[i]=true;}} ok=nk; } }
  // 近くの素焼きの肌を写して塗りつぶす
public static void Clone(Img s,int x0,int y0,int x1,int y1,int dx,int dy,double k){ var o=(byte[])s.D.Clone(); for(int y=y0;y<y1;y++) for(int x=x0;x<x1;x++){ double e=Math.Min(Math.Min(x-x0,x1-1-x),y-y0+2)/6.0; e=Math.Max(0,Math.Min(1,e)); int p=(y*s.W+x)*4,q=((y+dy)*s.W+x+dx)*4; for(int c=0;c<3;c++) s.D[p+c]=B(o[p+c]*(1-e)+o[q+c]*k*e); } }
  // 机に隠れていたスカートの左側を、見えている布を折り返して描き足す
  public static void ExtendMaid(Img r,int[] left,int yStart){ int w=r.W; for(int y=yStart;y<r.H;y++){ int xb=0; int from=left[0]; for(int x=0;x<w-4;x++){ if(r.D[(y*w+x)*4+3]>245&&r.D[(y*w+x+4)*4+3]>245){ xb=x+3; break; } } if(xb==0)continue;
      double xl=0; for(int k=0;k<left.Length/2-1;k++) if(y>=left[k*2+1]&&y<=left[k*2+3]){ double t=(y-left[k*2+1])/(double)Math.Max(1,left[k*2+3]-left[k*2+1]); xl=left[k*2]*(1-t)+left[k*2+2]*t; }
      xl+=5*Math.Sin(y*.021); for(int x=xb;x>=Math.Max(0,(int)xl-2);x--){ int sx=2*xb-x+2; int span=w-60-xb; if(span<20)break; int d=sx-xb; d=d%(2*span); if(d>=span)d=2*span-1-d; int q=(y*w+xb+d)*4,p=(y*w+x)*4; double k=1-0.5*Math.Min(1,(xb-x)/170.0); for(int c=0;c<3;c++)r.D[p+c]=B(r.D[q+c]*k); r.D[p+3]=B(Math.Min(1,(x-xl)/2.5)*255); } } Bleed(r,8); }
  public static void MirrorBottom(Img r,int y0){ int w=r.W; for(int y=y0;y<r.H;y++){ int sy=2*y0-y-6; Buffer.BlockCopy(r.D,sy*w*4,r.D,y*w*4,w*4);} }
  // 背景：マスク部分を左右の壁の色でつなぎ、原画の壁のひび・筆致を重ねる
  public static Img Background(Img s,float[] m,int L,int R){ int W=s.W,H=s.H; var d=Box(m,W,H,11); var o=(Img)null; var f=new float[3][]; for(int c=0;c<3;c++){f[c]=new float[W*H];for(int i=0;i<W*H;i++)f[c][i]=s.D[i*4+c];}
    var sm=new float[3][]; var wide=new float[3][]; for(int c=0;c<3;c++){ sm[c]=Box(f[c],W,H,9); wide[c]=new float[W*H]; for(int x=0;x<W;x++){ double a=0;int n=0; for(int y=-45;y<H;y++){ if(y+45<H){a+=sm[c][(y+45)*W+x];n++;} if(y-46>=0){a-=sm[c][(y-46)*W+x];n--;} if(y>=0)wide[c][y*W+x]=(float)(a/n);} } } var g=new float[3][]; for(int c=0;c<3;c++) g[c]=(float[])f[c].Clone(); var mk=new bool[W*H];
    for(int y=0;y<H;y++){ int x=0; while(x<W){ if(d[y*W+x]<0.01f){x++;continue;} int a=x; while(x<W&&d[y*W+x]>=0.01f)x++; int b=x; int la=a-14,rb=b+12; bool hl=la>=0,hr=rb<W; for(int i=a;i<b;i++){ double t=(i-a)/(double)Math.Max(1,b-a); t=t*t*(3-2*t); mk[y*W+i]=true; for(int c=0;c<3;c++){ float l=hl?wide[c][y*W+la]:sm[c][y*W+Math.Min(rb,W-1)]*.35f, r=hr?sm[c][y*W+rb]:sm[c][y*W+Math.Max(la,0)]; g[c][y*W+i]=(float)(l*(1-t)+r*t);} } } }
    for(int c=0;c<3;c++){ var bl=Box(Box(g[c],W,H,13),W,H,13); for(int y=0;y<H;y++)for(int x=0;x<W;x++){int i=y*W+x;if(!mk[i])continue; int px=1490+Tri(x,360),py=990+Tri(y,480); int k=py*W+px; g[c][i]=bl[i]*(1+(f[c][k]-sm[c][k])/Math.Max(60f,sm[c][k])*0.9f);} }
    o=new Img(W+L+R,H); for(int y=0;y<H;y++)for(int x=0;x<o.W;x++){ int sx=x-L; double k=1; if(sx<0){ int e=-sx; sx=Tri(e,225); k=Math.Max(.03,1-e/120.0); } else if(sx>=W-38){ int e=sx-W+38; if(y<1690){ int mx=W-38-Tri(e,380), kx=1490+Tri(e+137,360), ky=990+Tri(y+211,480), kk=ky*W+kx, pp=(y*o.W+x)*4; for(int c=0;c<3;c++)o.D[pp+c]=B(wide[c][y*W+mx]*(1+(f[c][kk]-sm[c][kk])/sm[c][kk]*.9f)); o.D[pp+3]=255; continue; } sx=W-38-Tri(e,105); } int p=(y*o.W+x)*4; for(int c=0;c<3;c++)o.D[p+c]=B(g[c][y*W+sx]*k); o.D[p+3]=255; } return o; }
  static int Tri(int v,int n){ v%=2*n; return v<n?v:2*n-1-v; }
  public static void ExtendTable(Img r,int L,int yEdge,int bottom){ int w=r.W; for(int y=0;y<bottom;y++)for(int x=0;x<L;x++){ int e=L-x; int sy=y; int p=(y*w+x)*4; int q=(sy*w+L+Tri(e,300))*4; double a=(y-(yEdge+e*0.85))/3.0; for(int c=0;c<3;c++)r.D[p+c]=r.D[q+c]; r.D[p+3]=B(Math.Max(0,Math.Min(1,a))*255);} for(int y=bottom;y<r.H;y++){ Buffer.BlockCopy(r.D,(2*bottom-y-4)*w*4,r.D,y*w*4,w*4); for(int x=0;x<w;x++) r.D[(y*w+x)*4+3]=r.D[((bottom-6)*w+x)*4+3]; } }
  public static float[] Union(float[] a,float[] b){var o=new float[a.Length];for(int i=0;i<o.Length;i++)o[i]=Math.Max(a[i],b[i]);return o;}
  // 原画の筆致・ひび割れだけを取り出した灰色のタイル（128=変化なし）
  public static Img Detail(Img s,int x0,int y0,int n,double gain){ var r=new Img(n*2,n*2); int W=s.W,H=s.H; var g=new float[W*H]; for(int i=0;i<g.Length;i++)g[i]=s.D[i*4]*.11f+s.D[i*4+1]*.59f+s.D[i*4+2]*.3f; var b=Box(g,W,H,12); for(int y=0;y<2*n;y++)for(int x=0;x<2*n;x++){int k=(y0+Tri(y,n))*W+x0+Tri(x,n);double v=128+(g[k]/Math.Max(20,b[k])-1)*128*gain;int p=(y*2*n+x)*4;r.D[p]=r.D[p+1]=r.D[p+2]=B(v);r.D[p+3]=255;} return r; }
}
'@
$tmp = Join-Path ([IO.Path]::GetTempPath()) ('cut' + [Guid]::NewGuid().ToString('N')); New-Item -ItemType Directory $tmp | Out-Null
$s = [Img]::Load("$root\assets\milkmaid.jpg"); $W = $s.W; $H = $s.H
if ($W -ne 1920 -or $H -ne 2153) { throw "1920x2153 の画像が必要です ($W x $H)" }

[int[]]$maid = 1150,329,1200,331,1237,342,1262,359,1278,384,1289,419,1291,456,1286,494,1295,525,1306,556,1314,594,1312,625,1319,662,1322,697,1344,716,1362,737,1380,780,1396,814,1405,850,1407,907,1396,943,1375,982,1371,1036,1357,1093,1339,1132,1325,1154,1334,1171,1332,1187,1354,1207,1364,1243,1379,1286,1394,1349,1404,1400,1404,1500,1412,1533,1429,1608,1432,1658,1417,1717,1400,1775,1396,1804,1404,1892,1408,2017,1412,2160,1143,2160,1121,2075,1083,1892,1050,1750,1017,1625,996,1554,985,1529,980,1480,950,1467,922,1441,903,1408,889,1394,872,1356,846,1318,830,1298,800,1290,760,1293,683,1300,640,1301,600,1294,575,1270,566,1240,567,1215,557,1190,556,1165,562,1140,575,1117,580,1105,567,1085,564,1057,575,1032,600,1007,630,985,665,975,697,972,691,943,728,932,757,918,778,878,814,828,832,793,859,762,875,731,906,694,944,669,968,650,944,645,922,631,917,609,928,581,944,550,962,516,984,487,1000,456,1012,431,1037,412,1062,381,1094,353,1119,336
[int[]]$maidHole = 668,1067,695,1082,735,1092,777,1097,797,1112,791,1140,794,1172,789,1184,780,1150,757,1120,717,1098,682,1083
[int[]]$table = -10,1716,50,1645,100,1586,114,1555,109,1491,123,1436,155,1382,182,1364,227,1391,273,1409,300,1395,364,1386,418,1391,455,1373,491,1373,527,1395,555,1423,591,1438,636,1455,673,1459,700,1438,732,1427,750,1450,755,1435,784,1432,789,1395,809,1386,832,1395,850,1414,895,1398,903,1427,900,1455,914,1453,945,1464,977,1473,973,1505,975,1527,986,1545,1009,1600,1045,1727,1083,1892,1121,2075,1143,2165,-10,2165
[int[]]$jugB = 341,1218,364,1216,366,1232,450,1232,464,1255,464,1318,505,1350,512,1400,300,1410,306,1355,305,1309,327,1277,338,1268
[int[]]$jugBHole = 318,1300,337,1291,337,1336,320,1348
[int[]]$bowl = 500,1290,860,1290,900,1440,500,1440
$none = [int[]]@()

$mm = [Cut]::Refine($s, [Cut]::Mask($W,$H,$maid,$maidHole), 6)
$mt = [Cut]::Refine($s, [Cut]::Mask($W,$H,$table,$none), 5)
$mj = [Cut]::Refine($s, [Cut]::Mask($W,$H,$jugB,$jugBHole), 4)
$all = [Cut]::Union([Cut]::Union($mm,$mt),[Cut]::Union([Cut]::Mask($W,$H,$jugB,$none),[Cut]::Mask($W,$H,$bowl,$none)))
$all = [Cut]::Union($all, [Cut]::Mask($W,$H,$maid,$none))
([Cut]::Background($s,$all,520,760)).Save("$tmp\bg.png")
([Cut]::Detail($s,1480,975,400,1.0)).Save("$tmp\detail.png")

# 小物
$items = @{
  basket = [int[]](276,327,406,320,485,343,570,396,564,464,559,528,475,702,264,633,276,506,285,422,269,348)
  pail   = [int[]](480,686,538,675,528,575,575,554,603,591,607,675,607,812,575,833,575,865,490,865,454,781,448,717)
  stove  = [int[]](1493,1812,1619,1772,1757,1809,1751,1836,1746,1962,1762,1971,1630,2015,1488,1967,1503,1952,1498,1841)
  bread  = [int[]](800,1386,832,1395,850,1414,895,1398,903,1427,895,1450,880,1470,884,1520,860,1552,790,1562,735,1545,727,1505,745,1475,750,1445,784,1432,788,1400)
  loaf   = [int[]](114,1555,109,1491,123,1436,155,1382,182,1364,227,1391,273,1409,300,1395,364,1386,418,1391,455,1373,491,1373,527,1395,555,1423,600,1440,628,1470,618,1540,590,1600,540,1645,440,1668,300,1665,190,1635,130,1590)
}
foreach ($k in $items.Keys) { $p=$items[$k]; $xs=0..($p.Length/2-1)|%{$p[$_*2]}; $ys=0..($p.Length/2-1)|%{$p[$_*2+1]}; $a=($xs|measure -Min -Max); $b=($ys|measure -Min -Max)
  $m=[Cut]::Refine($s,[Cut]::Mask($W,$H,$p,$none),5); ([Cut]::Extract($s,$m,$a.Minimum-8,$b.Minimum-8,$a.Maximum-$a.Minimum+16,$b.Maximum-$b.Minimum+16)).Save("$tmp\$k.png") }
([Cut]::Extract($s,$mj,292,1206,230,206)).Save("$tmp\tankard.png")

$t=[Cut]::Extract($s,$mt,-400,1350,1560,1000); [Cut]::ExtendTable($t,400,366,800); $t.Save("$tmp\table.png")

# 描かれている牛乳を消してから人物を切り抜く（牛乳はゲーム側で流す）
[Cut]::Clone($s,616,1230,684,1266,-46,24,.82); [Cut]::Clone($s,630,1260,662,1306,-42,-12,.8)
$r=[Cut]::Extract($s,$mm,540,310,900,2100)
[int[]]$left = 296,985,250,1070,232,1190,236,1390,262,1846
[Cut]::ExtendMaid($r,$left,985); [Cut]::MirrorBottom($r,1838); $r.Save("$tmp\maid.png")

$out="$root\assets\cut"
foreach ($f in 'maid','table','tankard','basket','pail','stove','bread','loaf') { ffmpeg -v error -y -i "$tmp\$f.png" -c:v libwebp -quality 88 -pix_fmt yuva420p "$out\$f.webp" }
ffmpeg -v error -y -i "$tmp\bg.png" -vf scale=2048:-2 -c:v libwebp -quality 86 -pix_fmt yuv420p "$out\bg.webp"
ffmpeg -v error -y -i "$tmp\detail.png" -vf scale=512:512 -c:v libwebp -quality 85 -pix_fmt yuv420p "$out\detail.webp"
if ($args[0]) { Copy-Item "$tmp\*.png" $args[0] -ErrorAction SilentlyContinue }
Remove-Item $tmp -Recurse -Force
Get-ChildItem $out | % { "$($_.Name) $($_.Length)" }
