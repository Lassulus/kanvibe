{
  description = "KanVibe - AI Agent Task Management Kanban Board";

  inputs = {
    nixpkgs.url = "github:NixOS/nixpkgs/nixos-unstable";
  };

  outputs = { self, nixpkgs }:
    let
      supportedSystems = [ "x86_64-linux" "aarch64-linux" "aarch64-darwin" "x86_64-darwin" ];
      forAllSystems = nixpkgs.lib.genAttrs supportedSystems;
    in
    {
      packages = forAllSystems (system:
        let
          pkgs = nixpkgs.legacyPackages.${system};
          kanvibe = pkgs.callPackage ./package.nix { };
        in
        {
          inherit kanvibe;
          default = kanvibe;
        }
      );

      nixosModules.default = import ./module.nix self;
    };
}
