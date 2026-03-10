{
  lib,
  stdenv,
  nodejs,
  pnpm_10,
  fetchPnpmDeps,
  pnpmConfigHook,
  makeWrapper,
  tmux,
  git,
  openssh,
}:

stdenv.mkDerivation (finalAttrs: {
  pname = "kanvibe";
  version = "0.1.0";

  src = lib.fileset.toSource {
    root = ./.;
    fileset = lib.fileset.difference ./. (
      lib.fileset.unions (
        map lib.fileset.maybeMissing [
          ./.git
          ./.claude
          ./.serena
          ./test
          ./docs
          ./.env
          ./.env.example
        ]
      )
    );
  };

  nativeBuildInputs = [
    nodejs
    pnpm_10
    pnpmConfigHook
    makeWrapper
  ];

  pnpmDeps = fetchPnpmDeps {
    pname = "kanvibe";
    inherit (finalAttrs) version src;
    pnpm = pnpm_10;
    hash = "sha256-POorUzaa5JFmQygDNlGY7G4XoZOf7iW6UIyqgmF05b0=";
    fetcherVersion = 2;
  };

  buildPhase = ''
    runHook preBuild

    export NEXT_TELEMETRY_DISABLED=1
    pnpm build

    runHook postBuild
  '';

  installPhase = ''
    runHook preInstall

    mkdir -p $out/lib/kanvibe

    # Copy the built Next.js app
    cp -r .next $out/lib/kanvibe/.next

    # Copy runtime files
    cp boot.js $out/lib/kanvibe/
    cp server.ts $out/lib/kanvibe/
    cp next.config.ts $out/lib/kanvibe/
    cp package.json $out/lib/kanvibe/
    cp -r src $out/lib/kanvibe/src
    cp -r messages $out/lib/kanvibe/messages
    cp -r public $out/lib/kanvibe/public 2>/dev/null || true

    # node_modules needed at runtime (tsx, typeorm, node-pty, etc.)
    cp -r node_modules $out/lib/kanvibe/node_modules

    mkdir -p $out/bin
    makeWrapper ${nodejs}/bin/node $out/bin/kanvibe \
      --add-flags "$out/lib/kanvibe/boot.js" \
      --set NODE_ENV production \
      --prefix PATH : ${lib.makeBinPath [ tmux git openssh ]}

    runHook postInstall
  '';

  meta = {
    description = "AI Agent Task Management Kanban Board";
    homepage = "https://github.com/rookedsysc/kanvibe";
    license = lib.licenses.agpl3Only;
    mainProgram = "kanvibe";
    platforms = lib.platforms.unix;
  };
})
