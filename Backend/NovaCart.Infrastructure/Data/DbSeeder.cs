using Microsoft.EntityFrameworkCore;
using NovaCart.Domain.Entities;

namespace NovaCart.Infrastructure.Data
{
    public static class DbSeeder
    {
        public static async Task SeedProductsAsync(ApplicationDbContext context, string? webRootPath)
        {
            var categoriesCount = await context.Categories.CountAsync();
            var productsCount = await context.Products.CountAsync();
            Console.WriteLine($"[Seeder] Categories={categoriesCount}, Products={productsCount}");

            if (categoriesCount > 0 || productsCount > 0)
            {
                Console.WriteLine("[Seeder] فيه داتا موجودة، تم التخطي.");
                return;
            }

            Console.WriteLine("[Seeder] جاري إضافة التصنيفات والمنتجات...");

            // ===== التصنيفات =====
            var electronics = new Category { Name = "إلكترونيات", Description = "هواتف وحواسيب وسماعات وأجهزة ذكية" };
            var fashion = new Category { Name = "أزياء", Description = "ملابس وأحذية وإكسسوارات للجميع" };
            var home = new Category { Name = "المنزل والمطبخ", Description = "كل ما تحتاجه لمنزل مريح وعصري" };
            var sports = new Category { Name = "رياضة ولياقة", Description = "معدات وأدوات لحياة نشيطة وصحية" };
            var beauty = new Category { Name = "جمال وعناية", Description = "العناية بالبشرة والعطور والعناية الشخصية" };

            await context.Categories.AddRangeAsync(electronics, fashion, home, sports, beauty);
            await context.SaveChangesAsync();

            // ===== الصور: wwwroot/images/products =====
            var imagesFolder = Path.Combine(webRootPath ?? string.Empty, "images", "products");
            Console.WriteLine($"[Seeder] مسار الصور: {imagesFolder} (موجود؟ {Directory.Exists(imagesFolder)})");

            var existingFiles = Directory.Exists(imagesFolder)
                ? Directory.GetFiles(imagesFolder).Select(Path.GetFileName).Where(n => n != null).Cast<string>().ToList()
                : new List<string>();
            var missing = new List<string>();

            string Img(string baseName)
            {
                var file = existingFiles.FirstOrDefault(f =>
                    f.StartsWith(baseName + ".", StringComparison.OrdinalIgnoreCase));

                if (file == null)
                {
                    missing.Add(baseName);
                    return $"/images/products/{baseName}.jpg";
                }
                return $"/images/products/{file}";
            }

            var products = new List<Product>
            {
                // ---------- إلكترونيات ----------
                new() { Name = "سماعة رأس لاسلكية بخاصية عزل الضوضاء", Description = "سماعة بلوتوث over-ear مع عزل نشط للضوضاء وبطارية تدوم 30 ساعة.", Price = 2499m, StockQuantity = 40, ImageUrl = Img("headphones"), CategoryId = electronics.Id },
                new() { Name = "هاتف ذكي 128 جيجا", Description = "شاشة AMOLED مقاس 6.5 بوصة، كاميرا 50 ميجابكسل، شحن سريع ودعم 5G.", Price = 12999m, StockQuantity = 25, ImageUrl = Img("smartphone"), CategoryId = electronics.Id },
                new() { Name = "لابتوب رفيع 15 بوصة", Description = "معالج Core i7، رام 16 جيجا، SSD سعة 512 جيجا. مثالي للعمل والدراسة.", Price = 27999m, StockQuantity = 12, ImageUrl = Img("laptop"), CategoryId = electronics.Id },
                new() { Name = "ساعة ذكية الإصدار الخامس", Description = "مستشعر نبض القلب، GPS، تتبع النوم ومقاومة للماء.", Price = 3299m, StockQuantity = 60, ImageUrl = Img("smartwatch"), CategoryId = electronics.Id },
                new() { Name = "سماعة بلوتوث محمولة", Description = "سماعة مقاومة للماء بصوت باس عميق وتشغيل لمدة 12 ساعة.", Price = 899m, StockQuantity = 80, ImageUrl = Img("speaker"), CategoryId = electronics.Id },

                // ---------- أزياء ----------
                new() { Name = "جاكيت جينز كلاسيكي", Description = "جاكيت جينز بقصة عادية من القطن المتين، يناسب كل المواسم.", Price = 1199m, StockQuantity = 50, ImageUrl = Img("denim-jacket"), CategoryId = fashion.Id },
                new() { Name = "حذاء رياضي للجري", Description = "حذاء خفيف الوزن وقابل للتهوية بنعل مبطن لراحة طوال اليوم.", Price = 1599m, StockQuantity = 70, ImageUrl = Img("sneakers"), CategoryId = fashion.Id },
                new() { Name = "شنطة كروس جلد طبيعي", Description = "شنطة من الجلد الطبيعي بحزام قابل للتعديل وجيوب متعددة.", Price = 1399m, StockQuantity = 30, ImageUrl = Img("leather-bag"), CategoryId = fashion.Id },
                new() { Name = "تيشيرت قطن بياقة دائرية", Description = "تيشيرت ناعم من القطن 100% متوفر بعدة ألوان.", Price = 349m, StockQuantity = 200, ImageUrl = Img("tshirt"), CategoryId = fashion.Id },
                new() { Name = "نظارة شمسية بعدسات مستقطبة", Description = "حماية UV400 بإطار معدني خفيف الوزن.", Price = 799m, StockQuantity = 45, ImageUrl = Img("sunglasses"), CategoryId = fashion.Id },

                // ---------- المنزل والمطبخ ----------
                new() { Name = "ماكينة قهوة قابلة للبرمجة", Description = "ماكينة قهوة بسعة 12 كوب مع مؤقت وإيقاف تلقائي وفلتر قابل لإعادة الاستخدام.", Price = 1499m, StockQuantity = 35, ImageUrl = Img("coffee-maker"), CategoryId = home.Id },
                new() { Name = "طقم أواني طهي غير لاصقة (10 قطع)", Description = "طقم حلل وأطباق متين غير لاصق يناسب جميع أنواع المواقد.", Price = 2299m, StockQuantity = 20, ImageUrl = Img("cookware"), CategoryId = home.Id },
                new() { Name = "قلاية هوائية 5 لتر", Description = "طهي صحي بدون زيت أو بزيت قليل. شاشة لمس رقمية و8 برامج جاهزة.", Price = 2799m, StockQuantity = 28, ImageUrl = Img("air-fryer"), CategoryId = home.Id },
                new() { Name = "وسادة ميموري فوم طبية", Description = "وسادة مريحة تدعم الرقبة والعمود الفقري لنوم أفضل.", Price = 499m, StockQuantity = 90, ImageUrl = Img("pillow"), CategoryId = home.Id },
                new() { Name = "مصباح مكتب LED", Description = "مصباح بإضاءة قابلة للتعتيم و3 أوضاع ألوان ومنفذ شحن USB.", Price = 399m, StockQuantity = 75, ImageUrl = Img("desk-lamp"), CategoryId = home.Id },

                // ---------- رياضة ولياقة ----------
                new() { Name = "سجادة يوجا مانعة للانزلاق", Description = "سجادة صديقة للبيئة بسمك 6 مم مع حزام للحمل.", Price = 449m, StockQuantity = 100, ImageUrl = Img("yoga-mat"), CategoryId = sports.Id },
                new() { Name = "طقم دمبل قابل للتعديل (20 كجم)", Description = "دمبل موفر للمساحة لتمارين كامل الجسم في المنزل.", Price = 1899m, StockQuantity = 22, ImageUrl = Img("dumbbells"), CategoryId = sports.Id },
                new() { Name = "زجاجة مياه حافظة للحرارة 1 لتر", Description = "زجاجة ستانلس ستيل تحفظ البرودة 24 ساعة أو السخونة 12 ساعة.", Price = 299m, StockQuantity = 150, ImageUrl = Img("water-bottle"), CategoryId = sports.Id },
                new() { Name = "طقم أحزمة مقاومة", Description = "5 مستويات مقاومة مع مقابض ودعامة للباب وحقيبة حمل.", Price = 249m, StockQuantity = 120, ImageUrl = Img("resistance-bands"), CategoryId = sports.Id },
                new() { Name = "كرة قدم مقاس 5", Description = "كرة قدم متينة بجودة المباريات وسطح عالي الالتصاق.", Price = 399m, StockQuantity = 65, ImageUrl = Img("football"), CategoryId = sports.Id },

                // ---------- جمال وعناية ----------
                new() { Name = "سيروم فيتامين C للوجه", Description = "سيروم مفتح للبشرة بتركيز 15% فيتامين C وحمض الهيالورونيك.", Price = 549m, StockQuantity = 85, ImageUrl = Img("face-serum"), CategoryId = beauty.Id },
                new() { Name = "عطر رجالي 100 مل", Description = "عطر خشبي يدوم طويلاً بنفحات الأرز والعنبر.", Price = 1799m, StockQuantity = 40, ImageUrl = Img("perfume"), CategoryId = beauty.Id },
                new() { Name = "كريم مرطب بعامل حماية SPF 30", Description = "مرطب يومي خفيف مع حماية من الشمس لجميع أنواع البشرة.", Price = 329m, StockQuantity = 110, ImageUrl = Img("moisturizer"), CategoryId = beauty.Id },
                new() { Name = "سشوار كهربائي 2200 واط", Description = "سشوار أيوني سريع التجفيف بـ3 درجات حرارة وزر هواء بارد.", Price = 899m, StockQuantity = 55, ImageUrl = Img("hair-dryer"), CategoryId = beauty.Id },
                new() { Name = "ماكينة تهذيب اللحية القابلة للشحن", Description = "ماكينة لاسلكية بـ20 مستوى طول وجسم مقاوم للماء.", Price = 649m, StockQuantity = 60, ImageUrl = Img("beard-trimmer"), CategoryId = beauty.Id },
            };

            await context.Products.AddRangeAsync(products);
            await context.SaveChangesAsync();

            Console.WriteLine($"[Seeder] تم إضافة {products.Count} منتج بنجاح.");

            if (missing.Count > 0)
                Console.WriteLine("⚠️ صور ناقصة في wwwroot/images/products: " + string.Join(", ", missing));
            else
                Console.WriteLine("✅ كل صور المنتجات موجودة.");
        }
    }
}