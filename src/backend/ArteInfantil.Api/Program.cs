using ArteInfantil.Application;
using ArteInfantil.Infrastructure;
using Microsoft.AspNetCore.Identity;
using Microsoft.EntityFrameworkCore;

WebApplicationBuilder builder = WebApplication.CreateBuilder(args);

string connectionString = builder.Configuration.GetConnectionString("FamilyDatabase")
    ?? throw new InvalidOperationException("Falta configurar la conexión FamilyDatabase.");

builder.Services.AddDbContext<FamilyDbContext>(options => options.UseSqlServer(connectionString));
builder.Services.AddScoped<IChildProfileRepository, ChildProfileRepository>();
builder.Services.AddScoped<IChildProfileSharing, ChildProfileSharing>();
builder.Services.AddScoped<IArtworkRepository, ArtworkRepository>();
builder.Services.AddScoped<IArtworkLinkRepository, ArtworkLinkRepository>();
builder.Services.AddScoped<IArtworkVoiceNoteRepository, ArtworkVoiceNoteRepository>();
builder.Services.AddSingleton<IAudioConverter, FfmpegAudioConverter>();
builder.Services.AddScoped<IArtworkCollectionRepository, ArtworkCollectionRepository>();
builder.Services.AddScoped<ICollectionArchiveExporter, CollectionArchiveExporter>();
string artworkPhotoDirectory = builder.Configuration["ArtworkPhotos:Directory"] ??
    Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData), "ArteInfantil", "ArtworkPhotos");
builder.Services.AddSingleton<IArtworkPhotoStorage>(new LocalArtworkPhotoStorage(artworkPhotoDirectory));
builder.Services.AddSingleton(TimeProvider.System);

builder.Services.AddIdentityCore<FamilyAccount>(options =>
    {
        options.User.RequireUniqueEmail = true;
        options.Password.RequiredLength = 12;
    })
    .AddErrorDescriber<ArteInfantil.Api.SpanishIdentityErrorDescriber>()
    .AddEntityFrameworkStores<FamilyDbContext>()
    .AddSignInManager();

builder.Services.AddAuthentication(IdentityConstants.ApplicationScheme)
    .AddIdentityCookies();
builder.Services.ConfigureApplicationCookie(options =>
{
    options.Cookie.Name = "ArteInfantil.Session";
    options.Cookie.HttpOnly = true;
    options.Cookie.SameSite = SameSiteMode.Strict;
    options.Cookie.SecurePolicy = CookieSecurePolicy.Always;
});

builder.Services.AddAuthorization();
builder.Services.AddControllers();
builder.Services.AddOpenApi();
builder.Services.AddHostedService<ArteInfantil.Api.PhotoDeletionWorker>();

WebApplication app = builder.Build();

if (app.Environment.IsDevelopment())
{
    app.MapOpenApi();
}

app.UseHttpsRedirection();
app.UseAuthentication();
app.UseAuthorization();
app.MapControllers();
app.Run();
